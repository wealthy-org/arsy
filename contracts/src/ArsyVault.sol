// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.30;

import {ERC4626, ERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {TickMath} from "@uniswap/v3-core/contracts/libraries/TickMath.sol";
import {FullMath} from "@uniswap/v3-core/contracts/libraries/FullMath.sol";
import {LiquidityAmounts} from "@uniswap/v3-periphery/contracts/libraries/LiquidityAmounts.sol";
import {IUniswapV3Pool, INonfungiblePositionManager, ISwapRouter02, IAggregator} from "./Interfaces.sol";

/// @title ARSY USDG vault
/// @notice One USDG deposit, held as a single Uniswap V3 position in one whitelisted Stock Token pool at a time.
///         Fees are collected on every state change; `performanceFeeBps` of them goes to the treasury in kind.
/// @dev Exits are pro rata, so no price is needed to leave. `withdraw` (exact assets) is disabled: use `redeem`.
///      Unaudited. Do not hold funds you cannot lose.
contract ArsyVault is ERC4626, Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct PoolConfig {
        bool allowed;
        bool stockIsToken0;
        uint24 fee;
        int24 tickSpacing;
        address stock;
        address feed; // Chainlink, 8 decimals, USD per whole Stock Token
    }

    uint256 private constant BPS = 10_000;
    uint256 private constant Q96 = 1 << 96;
    uint256 public constant MAX_PERFORMANCE_FEE_BPS = 1_000;
    uint32 public constant TWAP_WINDOW = 30 minutes;

    INonfungiblePositionManager public immutable positions;
    ISwapRouter02 public immutable router;
    uint256 public immutable performanceFeeBps;

    address public keeper;
    address public treasury;

    uint256 public depositCap;
    bool public allowlistOn = true;
    mapping(address => bool) public allowed;

    int24 public maxTickDeviation = 100; // spot against TWAP, about 1%
    uint256 public maxOracleDeviationBps = 200;
    uint256 public maxOracleAge = 1 days;
    uint256 public maxSlippageBps = 100;
    uint256 public rotationCooldown = 3 days;
    int24 public rangeHalfWidth = 1_000; // ticks each side, about 10%

    mapping(address => PoolConfig) public pools;
    address public activePool;
    uint256 public tokenId;
    int24 public tickLower;
    int24 public tickUpper;
    uint256 public lastRotation;
    uint256 public lastRebalance;
    uint256 public constant REBALANCE_COOLDOWN = 1 hours;

    event PoolSet(address indexed pool, bool allowed);
    event Invested(address indexed pool, uint256 tokenId, int24 tickLower, int24 tickUpper, uint128 liquidity);
    event Exited(address indexed pool, uint256 usdgAfter);
    event Rotated(address indexed fromPool, address indexed toPool);
    event Rebalanced(address indexed pool);
    event Harvested(address indexed pool, uint256 usdgFees, uint256 stockFees, uint256 usdgToTreasury, uint256 stockToTreasury);

    error NotKeeper();
    error NotAllowed();
    error PoolNotAllowed();
    error PriceOffTwap();
    error PriceOffOracle();
    error StaleOracle();
    error TooSoon();
    error InRange();
    error NoPool();
    error MinAssets(uint256 got, uint256 min);
    error UseRedeem();
    error BadConfig();

    constructor(
        IERC20 usdg,
        INonfungiblePositionManager positions_,
        ISwapRouter02 router_,
        address owner_,
        address keeper_,
        address treasury_,
        uint256 performanceFeeBps_,
        uint256 depositCap_
    ) ERC4626(usdg) ERC20("ARSY USDG Vault", "arsyUSDG") Ownable(owner_) {
        if (performanceFeeBps_ > MAX_PERFORMANCE_FEE_BPS || treasury_ == address(0)) revert BadConfig();
        positions = positions_;
        router = router_;
        keeper = keeper_;
        treasury = treasury_;
        performanceFeeBps = performanceFeeBps_;
        depositCap = depositCap_;
    }

    modifier onlyKeeper() {
        if (msg.sender != keeper && msg.sender != owner()) revert NotKeeper();
        _;
    }

    // ───────────── admin ─────────────

    function setPool(address pool, address feed, bool on) external onlyOwner {
        IUniswapV3Pool p = IUniswapV3Pool(pool);
        address t0 = p.token0();
        address t1 = p.token1();
        if (t0 != asset() && t1 != asset()) revert BadConfig();
        bool stockIsToken0 = t1 == asset();
        pools[pool] = PoolConfig(on, stockIsToken0, p.fee(), p.tickSpacing(), stockIsToken0 ? t0 : t1, feed);
        emit PoolSet(pool, on);
    }

    function setRoles(address keeper_, address treasury_) external onlyOwner {
        if (treasury_ == address(0)) revert BadConfig();
        keeper = keeper_;
        treasury = treasury_;
    }

    function setAccess(uint256 cap, bool allowlistOn_) external onlyOwner {
        depositCap = cap;
        allowlistOn = allowlistOn_;
    }

    function setAllowed(address who, bool on) external onlyOwner {
        allowed[who] = on;
    }

    function setLimits(int24 tickDev, uint256 oracleDevBps, uint256 oracleAge, uint256 slippageBps, uint256 cooldown, int24 halfWidth)
        external
        onlyOwner
    {
        if (tickDev <= 0 || tickDev > 500 || oracleDevBps > 500 || oracleAge > 4 days) revert BadConfig();
        if (slippageBps > 300 || cooldown < 1 hours || halfWidth < 100 || halfWidth > 20_000) revert BadConfig();
        maxTickDeviation = tickDev;
        maxOracleDeviationBps = oracleDevBps;
        maxOracleAge = oracleAge;
        maxSlippageBps = slippageBps;
        rotationCooldown = cooldown;
        rangeHalfWidth = halfWidth;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ───────────── views ─────────────

    /// @notice Idle USDG, Stock Token balance and the position, all valued at the 30 minute average price.
    function totalAssets() public view override returns (uint256 total) {
        total = IERC20(asset()).balanceOf(address(this));
        address pool = activePool;
        if (pool == address(0)) return total;

        PoolConfig memory c = pools[pool];
        uint160 sqrtP = TickMath.getSqrtRatioAtTick(_twapTick(pool));
        uint256 stock = IERC20(c.stock).balanceOf(address(this));
        if (tokenId != 0) {
            (uint256 a0, uint256 a1) = LiquidityAmounts.getAmountsForLiquidity(
                sqrtP, TickMath.getSqrtRatioAtTick(tickLower), TickMath.getSqrtRatioAtTick(tickUpper), _liquidity()
            );
            stock += c.stockIsToken0 ? a0 : a1;
            total += c.stockIsToken0 ? a1 : a0;
        }
        total += _toUsdg(stock, sqrtP, c.stockIsToken0);
    }

    function inRange() public view returns (bool) {
        if (tokenId == 0) return false;
        (, int24 tick,,,,,) = IUniswapV3Pool(activePool).slot0();
        return tick >= tickLower && tick < tickUpper;
    }

    function maxDeposit(address receiver) public view override returns (uint256) {
        if (paused() || (allowlistOn && !allowed[receiver])) return 0;
        uint256 held = totalAssets();
        return held >= depositCap ? 0 : depositCap - held;
    }

    function maxMint(address receiver) public view override returns (uint256) {
        return convertToShares(maxDeposit(receiver));
    }

    function maxWithdraw(address) public pure override returns (uint256) {
        return 0;
    }

    // ───────────── users ─────────────

    function deposit(uint256 assets, address receiver) public override nonReentrant returns (uint256) {
        _beforeEntry();
        return super.deposit(assets, receiver);
    }

    function mint(uint256 shares, address receiver) public override nonReentrant returns (uint256) {
        _beforeEntry();
        return super.mint(shares, receiver);
    }

    function withdraw(uint256, address, address) public pure override returns (uint256) {
        revert UseRedeem();
    }

    /// @notice Redeem with a floor of `maxSlippageBps` under the average-price value.
    function redeem(uint256 shares, address receiver, address owner_) public override nonReentrant returns (uint256) {
        uint256 min = previewRedeem(shares) * (BPS - maxSlippageBps) / BPS;
        return _exitShares(shares, receiver, owner_, min);
    }

    /// @notice Redeem with your own floor. Works while paused and when the oracle is stale.
    function redeemWithMin(uint256 shares, address receiver, address owner_, uint256 minAssets)
        external
        nonReentrant
        returns (uint256)
    {
        return _exitShares(shares, receiver, owner_, minAssets);
    }

    /// @notice Emergency exit without any swap: you receive your share of USDG and of the Stock Token.
    function redeemInKind(uint256 shares, address receiver, address owner_)
        external
        nonReentrant
        returns (uint256 usdgOut, uint256 stockOut)
    {
        address stock;
        (usdgOut, stock, stockOut) = _burnAndPull(shares, owner_);
        if (usdgOut > 0) IERC20(asset()).safeTransfer(receiver, usdgOut);
        if (stockOut > 0) IERC20(stock).safeTransfer(receiver, stockOut);
        emit Withdraw(msg.sender, receiver, owner_, usdgOut, shares);
    }

    // ───────────── keeper ─────────────

    function harvest() external onlyKeeper nonReentrant {
        _harvest();
    }

    /// @notice Put idle funds to work in the active pool (or in `pool` when nothing is active).
    function invest(address pool) external onlyKeeper nonReentrant whenNotPaused {
        if (activePool == address(0)) {
            activePool = pool;
            lastRotation = block.timestamp;
        } else if (pool != activePool) {
            revert PoolNotAllowed();
        }
        _requireAllowed(pool);
        _checkPrice(pool);
        _harvest();
        if (tokenId == 0) _openRange(pool);
        _addLiquidity(pool);
    }

    function rotate(address to) external onlyKeeper nonReentrant whenNotPaused {
        address from = activePool;
        if (from == address(0)) revert NoPool();
        if (to == from) revert PoolNotAllowed();
        _requireAllowed(to);
        if (block.timestamp < lastRotation + rotationCooldown) revert TooSoon();
        _checkPrice(from);
        _checkPrice(to);

        _closeAll();
        activePool = to;
        lastRotation = block.timestamp;
        _openRange(to);
        _addLiquidity(to);
        emit Rotated(from, to);
    }

    /// @notice Re-centre the range once price has left it.
    function rebalance() external onlyKeeper nonReentrant whenNotPaused {
        address pool = activePool;
        if (tokenId == 0) revert NoPool();
        if (inRange()) revert InRange();
        if (block.timestamp < lastRebalance + REBALANCE_COOLDOWN) revert TooSoon();
        lastRebalance = block.timestamp;
        _requireAllowed(pool);
        _checkPrice(pool);
        _closeAll();
        _openRange(pool);
        _addLiquidity(pool);
        emit Rebalanced(pool);
    }

    /// @notice Pull everything back to idle USDG. Owner only: a keeper could otherwise exit and re-invest to dodge the cooldown.
    function exit() external onlyOwner nonReentrant {
        address pool = activePool;
        if (pool == address(0)) revert NoPool();
        _checkPrice(pool);
        _closeAll();
        activePool = address(0);
        emit Exited(pool, IERC20(asset()).balanceOf(address(this)));
    }

    // ───────────── internals ─────────────

    function _decimalsOffset() internal pure override returns (uint8) {
        return 6; // makes the first-depositor donation attack uneconomic
    }

    function _beforeEntry() private {
        if (activePool != address(0)) {
            _checkPrice(activePool);
            _harvest();
        }
    }

    function _requireAllowed(address pool) private view {
        if (!pools[pool].allowed) revert PoolNotAllowed();
    }

    function _twapTick(address pool) private view returns (int24 tick) {
        uint32[] memory ago = new uint32[](2);
        ago[0] = TWAP_WINDOW;
        (int56[] memory c,) = IUniswapV3Pool(pool).observe(ago);
        int56 d = c[1] - c[0];
        tick = int24(d / int56(uint56(TWAP_WINDOW)));
        if (d < 0 && d % int56(uint56(TWAP_WINDOW)) != 0) tick--;
    }

    /// @dev Refuses to trade or to price new shares when spot, TWAP and Chainlink disagree.
    function _checkPrice(address pool) private view {
        PoolConfig memory c = pools[pool];
        (, int24 spot,,,,,) = IUniswapV3Pool(pool).slot0();
        int24 twap = _twapTick(pool);
        int24 gap = spot > twap ? spot - twap : twap - spot;
        if (gap > maxTickDeviation) revert PriceOffTwap();

        (, int256 answer,, uint256 updatedAt,) = IAggregator(c.feed).latestRoundData();
        if (answer <= 0 || block.timestamp > updatedAt + maxOracleAge) revert StaleOracle();
        uint256 oracle = uint256(answer) / 100; // 8 decimals to USDG's 6, taking USDG as one dollar
        uint256 pooled = _toUsdg(1e18, TickMath.getSqrtRatioAtTick(twap), c.stockIsToken0);
        uint256 diff = pooled > oracle ? pooled - oracle : oracle - pooled;
        if (diff * BPS > oracle * maxOracleDeviationBps) revert PriceOffOracle();
    }

    function _toUsdg(uint256 stock, uint160 sqrtP, bool stockIsToken0) private pure returns (uint256) {
        return stockIsToken0
            ? FullMath.mulDiv(FullMath.mulDiv(stock, sqrtP, Q96), sqrtP, Q96)
            : FullMath.mulDiv(FullMath.mulDiv(stock, Q96, sqrtP), Q96, sqrtP);
    }

    function _toStock(uint256 usdg, uint160 sqrtP, bool stockIsToken0) private pure returns (uint256) {
        return stockIsToken0
            ? FullMath.mulDiv(FullMath.mulDiv(usdg, Q96, sqrtP), Q96, sqrtP)
            : FullMath.mulDiv(FullMath.mulDiv(usdg, sqrtP, Q96), sqrtP, Q96);
    }

    function _liquidity() private view returns (uint128 liquidity) {
        (,,,,,,, liquidity,,,,) = positions.positions(tokenId);
    }

    function _harvest() private {
        if (tokenId == 0) return;
        PoolConfig memory c = pools[activePool];
        // collect() pokes the pool itself, so owed fees are current. Principal stays in the position.
        (uint256 a0, uint256 a1) = _collect();
        (uint256 usdgFees, uint256 stockFees) = c.stockIsToken0 ? (a1, a0) : (a0, a1);
        uint256 usdgCut = usdgFees * performanceFeeBps / BPS;
        uint256 stockCut = stockFees * performanceFeeBps / BPS;
        if (usdgCut > 0) IERC20(asset()).safeTransfer(treasury, usdgCut);
        if (stockCut > 0) IERC20(c.stock).safeTransfer(treasury, stockCut);
        if (usdgFees > 0 || stockFees > 0) {
            emit Harvested(activePool, usdgFees, stockFees, usdgCut, stockCut);
        }
    }

    function _collect() private returns (uint256, uint256) {
        return positions.collect(
            INonfungiblePositionManager.CollectParams(tokenId, address(this), type(uint128).max, type(uint128).max)
        );
    }

    function _removeLiquidity(uint128 amount) private returns (uint256 a0, uint256 a1) {
        if (amount == 0) return (0, 0);
        positions.decreaseLiquidity(
            INonfungiblePositionManager.DecreaseLiquidityParams(tokenId, amount, 0, 0, block.timestamp)
        );
        return _collect();
    }

    function _closeAll() private {
        address pool = activePool;
        PoolConfig memory c = pools[pool];
        _harvest();
        if (tokenId != 0) {
            _removeLiquidity(_liquidity());
            positions.burn(tokenId);
            tokenId = 0;
        }
        uint256 stock = IERC20(c.stock).balanceOf(address(this));
        if (stock > 0) _sellStock(pool, stock, _minUsdg(pool, stock));
    }

    function _openRange(address pool) private {
        PoolConfig memory c = pools[pool];
        int24 twap = _twapTick(pool);
        int24 mid = (twap / c.tickSpacing) * c.tickSpacing;
        int24 half = (rangeHalfWidth / c.tickSpacing) * c.tickSpacing;
        if (half == 0) half = c.tickSpacing;
        tickLower = mid - half;
        tickUpper = mid + half;
    }

    function _addLiquidity(address pool) private {
        PoolConfig memory c = pools[pool];
        _balanceForRange(pool);

        uint256 usdg = IERC20(asset()).balanceOf(address(this));
        uint256 stock = IERC20(c.stock).balanceOf(address(this));
        if (usdg == 0 && stock == 0) return;
        (address t0, address t1) = c.stockIsToken0 ? (c.stock, asset()) : (asset(), c.stock);
        (uint256 a0, uint256 a1) = c.stockIsToken0 ? (stock, usdg) : (usdg, stock);
        IERC20(t0).forceApprove(address(positions), a0);
        IERC20(t1).forceApprove(address(positions), a1);

        uint128 added;
        if (tokenId == 0) {
            (tokenId, added,,) = positions.mint(
                INonfungiblePositionManager.MintParams(
                    t0, t1, c.fee, tickLower, tickUpper, a0, a1, 0, 0, address(this), block.timestamp
                )
            );
        } else {
            (added,,) = positions.increaseLiquidity(
                INonfungiblePositionManager.IncreaseLiquidityParams(tokenId, a0, a1, 0, 0, block.timestamp)
            );
        }
        IERC20(t0).forceApprove(address(positions), 0);
        IERC20(t1).forceApprove(address(positions), 0);
        emit Invested(pool, tokenId, tickLower, tickUpper, added);
    }

    /// @dev Swaps so that holdings match the token ratio the range needs at the current price.
    function _balanceForRange(address pool) private {
        PoolConfig memory c = pools[pool];
        (uint160 sqrtP,,,,,,) = IUniswapV3Pool(pool).slot0();
        (uint256 r0, uint256 r1) = LiquidityAmounts.getAmountsForLiquidity(
            sqrtP, TickMath.getSqrtRatioAtTick(tickLower), TickMath.getSqrtRatioAtTick(tickUpper), 1e18
        );
        uint256 ratioStock = _toUsdg(c.stockIsToken0 ? r0 : r1, sqrtP, c.stockIsToken0);
        uint256 ratioTotal = ratioStock + (c.stockIsToken0 ? r1 : r0);
        if (ratioTotal == 0) return;

        uint256 usdg = IERC20(asset()).balanceOf(address(this));
        uint256 stock = IERC20(c.stock).balanceOf(address(this));
        uint256 stockValue = _toUsdg(stock, sqrtP, c.stockIsToken0);
        uint256 wantValue = (usdg + stockValue) * ratioStock / ratioTotal;

        if (wantValue > stockValue) {
            uint256 spend = wantValue - stockValue;
            if (spend > usdg) spend = usdg;
            if (spend > 0) _buyStock(pool, spend);
        } else if (stockValue > wantValue) {
            uint256 sell = _toStock(stockValue - wantValue, sqrtP, c.stockIsToken0);
            if (sell > stock) sell = stock;
            if (sell > 0) _sellStock(pool, sell, _minUsdg(pool, sell));
        }
    }

    /// @dev Floor from the average price, less the pool fee and the slippage allowance.
    function _minUsdg(address pool, uint256 stock) private view returns (uint256) {
        PoolConfig memory c = pools[pool];
        uint256 fair = _toUsdg(stock, TickMath.getSqrtRatioAtTick(_twapTick(pool)), c.stockIsToken0);
        return fair * (1e6 - c.fee) / 1e6 * (BPS - maxSlippageBps) / BPS;
    }

    function _buyStock(address pool, uint256 usdgIn) private {
        PoolConfig memory c = pools[pool];
        uint256 fair = _toStock(usdgIn, TickMath.getSqrtRatioAtTick(_twapTick(pool)), c.stockIsToken0);
        _swap(asset(), c.stock, c.fee, usdgIn, fair * (1e6 - c.fee) / 1e6 * (BPS - maxSlippageBps) / BPS);
    }

    function _sellStock(address pool, uint256 amount, uint256 min) private returns (uint256) {
        PoolConfig memory c = pools[pool];
        return _swap(c.stock, asset(), c.fee, amount, min);
    }

    function _swap(address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint256 min)
        private
        returns (uint256 out)
    {
        IERC20(tokenIn).forceApprove(address(router), amountIn);
        out = router.exactInputSingle(
            ISwapRouter02.ExactInputSingleParams(tokenIn, tokenOut, fee, address(this), amountIn, min, 0)
        );
    }

    /// @dev Burns shares and frees the matching slice of idle funds and liquidity.
    function _burnAndPull(uint256 shares, address owner_)
        private
        returns (uint256 usdgOut, address stock, uint256 stockOut)
    {
        if (msg.sender != owner_) _spendAllowance(owner_, msg.sender, shares);
        _harvest();

        uint256 supply = totalSupply();
        address pool = activePool;
        usdgOut = IERC20(asset()).balanceOf(address(this)) * shares / supply;
        if (pool != address(0)) {
            PoolConfig memory c = pools[pool];
            stock = c.stock;
            stockOut = IERC20(stock).balanceOf(address(this)) * shares / supply;
        }
        _burn(owner_, shares);

        if (tokenId != 0) {
            uint128 slice = uint128(FullMath.mulDiv(_liquidity(), shares, supply));
            (uint256 a0, uint256 a1) = _removeLiquidity(slice);
            (uint256 u, uint256 s) = pools[pool].stockIsToken0 ? (a1, a0) : (a0, a1);
            usdgOut += u;
            stockOut += s;
        }
    }

    function _exitShares(uint256 shares, address receiver, address owner_, uint256 minAssets)
        private
        returns (uint256 assets)
    {
        address pool = activePool;
        (uint256 usdgOut,, uint256 stockOut) = _burnAndPull(shares, owner_);
        assets = usdgOut;
        if (stockOut > 0) assets += _sellStock(pool, stockOut, 0);
        if (assets < minAssets) revert MinAssets(assets, minAssets);
        IERC20(asset()).safeTransfer(receiver, assets);
        emit Withdraw(msg.sender, receiver, owner_, assets, shares);
    }
}
