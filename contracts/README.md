# ARSY contracts

`src/ArsyVault.sol`: ERC-4626 USDG vault holding one Uniswap V3 position in one whitelisted Stock Token pool.
**Unaudited. Not deployed. Do not put user funds in it.**

```sh
# libs are not committed: clone into lib/
git clone --depth 1 -b v5.4.0 https://github.com/OpenZeppelin/openzeppelin-contracts lib/openzeppelin-contracts
git clone --depth 1 -b 0.8 https://github.com/Uniswap/v3-core lib/v3-core
git clone --depth 1 -b 0.8 https://github.com/Uniswap/v3-periphery lib/v3-periphery
git clone --depth 1 -b v1.11.0 https://github.com/foundry-rs/forge-std lib/forge-std

forge test --fork-url https://rpc.mainnet.chain.robinhood.com -j 1
```

## Try it on a local fork

1. `anvil --fork-url https://rpc.mainnet.chain.robinhood.com`
2. `OWNER=.. KEEPER=.. TREASURY=.. forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --private-key .. --broadcast`
3. In `web/`: build with `NEXT_PUBLIC_VAULT`, `NEXT_PUBLIC_VAULT_BLOCK` and `NEXT_PUBLIC_RPC=http://127.0.0.1:8545`.
4. In `web/`: `VAULT=.. RPC_URL=http://127.0.0.1:8545 KEEPER_KEY=.. npm run keeper -- --send` (without `--send` it only simulates).

## How it differs from the dev brief

- One contract instead of vault, strategy, controller and router. No V4 adapter yet (release 4).
- Compound only. Earn-in-Stock is not built.
- Performance fee goes to a treasury address in kind (USDG and Stock Token). No buyback contract: buybacks are manual.
- `withdraw(assets)` is disabled, use `redeem`. Exits are pro rata, so a partial swap cost falls on the person leaving.
- Range rebalancing is limited to once an hour, rotation to once per cooldown (3 days).

## What an audit and the owner must know

- The owner is fully trusted: it picks pools and price feeds. Use a multisig.
- USDG is assumed to be one dollar when compared with Chainlink.
- Deposits and rotation stop when Chainlink is older than `maxOracleAge` (weekends). Redeeming stays open.
- Entry swap costs are shared by all holders, including costs caused by later deposits being invested.
- Uncollected fees are collected before every deposit and redeem; `previewDeposit` does not include them.
