// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.30;

import {Test, console} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ArsyVault} from "../src/ArsyVault.sol";
import {INonfungiblePositionManager, ISwapRouter02, IUniswapV3Pool, IAggregator} from "../src/Interfaces.sol";
import {Rhc} from "../script/Deploy.s.sol";

/// Run with: forge test --fork-url https://rpc.mainnet.chain.robinhood.com
contract ArsyVaultForkTest is Test {
    IERC20 constant usdg = IERC20(Rhc.USDG);
    ArsyVault vault;
    address[7] pool;
    address[7] feed;

    address keeper = makeAddr("keeper");
    address treasury = makeAddr("treasury");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address trader = makeAddr("trader");

    uint256 constant ANT = 0;
    uint256 constant MU = 2;

    function setUp() public {
        require(block.chainid == 4663, "fork Robinhood Chain");
        vault = new ArsyVault(
            usdg, INonfungiblePositionManager(Rhc.NPM), ISwapRouter02(Rhc.ROUTER), address(this), keeper, treasury, 1_000, 100_000e6
        );
        (pool, feed) = Rhc.pools();
        for (uint256 i; i < 7; i++) {
            vault.setPool(pool[i], feed[i], true);
        }
        _fund(alice, 1_000e6);
        _fund(bob, 1_000e6);
    }

    function _fund(address who, uint256 amount) internal {
        deal(Rhc.USDG, who, amount);
        vault.setAllowed(who, true);
        vm.prank(who);
        usdg.approve(address(vault), type(uint256).max);
    }

    function _deposit(address who, uint256 amount) internal returns (uint256 shares) {
        vm.prank(who);
        shares = vault.deposit(amount, who);
    }

    function _invest(uint256 i) internal {
        vm.prank(keeper);
        vault.invest(pool[i]);
    }

    function _stock(uint256 i) internal view returns (address s) {
        (,,,, s,) = vault.pools(pool[i]);
    }

    function _swap(address tokenIn, address tokenOut, uint24 fee, uint256 amount) internal returns (uint256 out) {
        vm.startPrank(trader);
        IERC20(tokenIn).approve(Rhc.ROUTER, amount);
        out = ISwapRouter02(Rhc.ROUTER).exactInputSingle(
            ISwapRouter02.ExactInputSingleParams(tokenIn, tokenOut, fee, trader, amount, 0, 0)
        );
        vm.stopPrank();
    }

    /// Time travel makes real Chainlink answers stale, so restate one as fresh at `answer`.
    function _setOracle(uint256 i, int256 answer) internal {
        vm.mockCall(
            feed[i],
            abi.encodeWithSelector(IAggregator.latestRoundData.selector),
            abi.encode(uint80(1), answer, block.timestamp, block.timestamp, uint80(1))
        );
    }

    function _oracle(uint256 i) internal view returns (int256 a) {
        (, a,,,) = IAggregator(feed[i]).latestRoundData();
    }

    function test_depositInvestRedeem() public {
        uint256 shares = _deposit(alice, 1_000e6);
        assertEq(vault.totalAssets(), 1_000e6);
        _invest(ANT);
        assertGt(vault.tokenId(), 0);
        assertTrue(vault.inRange());
        assertApproxEqRel(vault.totalAssets(), 1_000e6, 0.01e18);
        assertLt(usdg.balanceOf(address(vault)), 20e6, "most funds are in the pool");

        vm.prank(alice);
        uint256 got = vault.redeem(shares, alice, alice);
        assertApproxEqRel(got, 1_000e6, 0.01e18);
        assertEq(vault.totalSupply(), 0);
        console.log("round trip of 1000 USDG returned (6 dec):", got);
    }

    function test_lateDepositorGetsFairShare() public {
        uint256 a = _deposit(alice, 1_000e6);
        _invest(ANT);
        uint256 b = _deposit(bob, 1_000e6);
        assertApproxEqRel(a, b, 0.01e18);
        _invest(ANT); // top up the same position

        vm.prank(bob);
        uint256 gotB = vault.redeem(b, bob, bob);
        vm.prank(alice);
        uint256 gotA = vault.redeem(a, alice, alice);
        assertApproxEqRel(gotA, 1_000e6, 0.015e18);
        assertApproxEqRel(gotB, 1_000e6, 0.015e18);
    }

    function test_harvestPaysTenPercent() public {
        _deposit(alice, 1_000e6);
        _invest(ANT);
        deal(Rhc.USDG, trader, 20_000e6);
        uint256 bought = _swap(Rhc.USDG, _stock(ANT), 500, 20_000e6);
        _swap(_stock(ANT), Rhc.USDG, 500, bought);

        uint256 idle = usdg.balanceOf(address(vault));
        vm.prank(keeper);
        vault.harvest();
        uint256 cutUsdg = usdg.balanceOf(treasury);
        uint256 cutStock = IERC20(_stock(ANT)).balanceOf(treasury);
        assertGt(cutUsdg, 0);
        assertGt(cutStock, 0);
        // the vault keeps nine times what the treasury takes
        assertApproxEqRel(usdg.balanceOf(address(vault)) - idle, cutUsdg * 9, 0.01e18);
    }

    function test_rotateNeedsCooldownThenMoves() public {
        uint256 shares = _deposit(alice, 1_000e6);
        _invest(ANT);
        vm.prank(keeper);
        vm.expectRevert(ArsyVault.TooSoon.selector);
        vault.rotate(pool[MU]);

        int256 ant = _oracle(ANT);
        int256 mu = _oracle(MU);
        skip(3 days);
        _setOracle(ANT, ant);
        _setOracle(MU, mu);
        vm.prank(keeper);
        vault.rotate(pool[MU]);

        assertEq(vault.activePool(), pool[MU]);
        assertEq(IERC20(_stock(ANT)).balanceOf(address(vault)), 0, "old stock fully sold");
        assertApproxEqRel(vault.totalAssets(), 1_000e6, 0.02e18);
        vm.prank(alice);
        assertApproxEqRel(vault.redeem(shares, alice, alice), 1_000e6, 0.02e18);
    }

    function test_manipulatedPriceBlocksEntryButNotExit() public {
        uint256 shares = _deposit(alice, 1_000e6);
        _invest(ANT);
        deal(Rhc.USDG, trader, 300_000e6);
        _swap(Rhc.USDG, _stock(ANT), 500, 300_000e6);

        vm.prank(bob);
        vm.expectRevert(ArsyVault.PriceOffTwap.selector);
        vault.deposit(1_000e6, bob);
        vm.prank(keeper);
        vm.expectRevert(ArsyVault.PriceOffTwap.selector);
        vault.invest(pool[ANT]);

        vm.prank(alice);
        vault.redeemWithMin(shares, alice, alice, 0);
        assertEq(vault.totalSupply(), 0);
    }

    function test_rebalanceAfterPriceLeavesRange() public {
        vault.setLimits(100, 200, 1 days, 100, 3 days, 100);
        _deposit(alice, 1_000e6);
        _invest(ANT);
        vm.prank(keeper);
        vm.expectRevert(ArsyVault.InRange.selector);
        vault.rebalance();

        int24 before = vault.tickLower();
        deal(Rhc.USDG, trader, 100_000e6);
        uint256 size = 5_000e6;
        while (vault.inRange() && usdg.balanceOf(trader) >= size) {
            _swap(Rhc.USDG, _stock(ANT), 500, size);
        }
        assertFalse(vault.inRange(), "price left the range");

        skip(31 minutes); // the average catches up
        (, int24 tick,,,,,) = IUniswapV3Pool(pool[ANT]).slot0();
        assertTrue(tick < vault.tickLower() || tick >= vault.tickUpper());
        // the outside market moved too: Chainlink agrees with the new average
        (,,,, address s,) = vault.pools(pool[ANT]);
        _setOracle(ANT, int256(_priceAtPool(s) * 100));
        vm.prank(keeper);
        vault.rebalance();
        assertTrue(vault.inRange());
        assertTrue(vault.tickLower() != before);
    }

    /// USDG (6 dec) for one Stock Token, from a tiny probe swap, pool fee added back.
    function _priceAtPool(address stock) internal returns (uint256) {
        uint256 snap = vm.snapshotState();
        deal(Rhc.USDG, trader, 1e6);
        uint256 out = _swap(Rhc.USDG, stock, 500, 1e6);
        vm.revertToState(snap);
        return 1e6 * 1e18 / out * 9995 / 10_000;
    }

    function test_exitReturnsToUsdg() public {
        _deposit(alice, 1_000e6);
        _invest(ANT);
        vm.prank(keeper);
        vm.expectRevert();
        vault.exit();
        vault.exit();
        assertEq(vault.activePool(), address(0));
        assertEq(vault.tokenId(), 0);
        assertApproxEqRel(usdg.balanceOf(address(vault)), 1_000e6, 0.01e18);
    }

    function test_redeemInKindNeedsNoSwap() public {
        uint256 shares = _deposit(alice, 1_000e6);
        _invest(ANT);
        vm.prank(alice);
        (uint256 u, uint256 s) = vault.redeemInKind(shares, alice, alice);
        assertGt(u, 0);
        assertGt(s, 0);
        assertEq(IERC20(_stock(ANT)).balanceOf(alice), s);
    }

    function test_guards() public {
        vm.prank(alice);
        vm.expectRevert(ArsyVault.NotKeeper.selector);
        vault.invest(pool[ANT]);

        address eve = makeAddr("eve");
        assertEq(vault.maxDeposit(eve), 0, "not on the allowlist");
        deal(Rhc.USDG, eve, 10e6);
        vm.startPrank(eve);
        usdg.approve(address(vault), 10e6);
        vm.expectRevert();
        vault.deposit(10e6, eve);
        vm.stopPrank();

        uint256 shares = _deposit(alice, 500e6);
        vm.prank(alice);
        vm.expectRevert(ArsyVault.UseRedeem.selector);
        vault.withdraw(1e6, alice, alice);

        vm.prank(bob);
        vm.expectRevert();
        vault.redeem(shares, bob, alice); // no allowance

        vm.prank(alice);
        vm.expectRevert();
        vault.redeemWithMin(shares, alice, alice, 600e6);

        vault.pause();
        vm.prank(bob);
        vm.expectRevert();
        vault.deposit(10e6, bob);
        vm.prank(alice);
        vault.redeem(shares, alice, alice); // leaving still works

        vault.unpause();
        vault.setAccess(100e6, true);
        vm.prank(bob);
        vm.expectRevert();
        vault.deposit(200e6, bob); // over the cap
    }

    function test_staleOracleBlocksEntry() public {
        _deposit(alice, 500e6);
        _invest(ANT);
        skip(2 days);
        vm.prank(bob);
        vm.expectRevert(ArsyVault.StaleOracle.selector);
        vault.deposit(10e6, bob);
    }

    function test_everyWhitelistedPool() public {
        for (uint256 i; i < 7; i++) {
            uint256 snap = vm.snapshotState();
            uint256 shares = _deposit(alice, 500e6);
            _invest(i);
            assertApproxEqRel(vault.totalAssets(), 500e6, 0.02e18);
            vm.prank(alice);
            uint256 got = vault.redeem(shares, alice, alice);
            console.log("pool", i, "500 USDG round trip:", got);
            assertApproxEqRel(got, 500e6, 0.02e18);
            vm.revertToState(snap);
        }
    }
}
