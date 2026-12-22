// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.30;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ArsyVault} from "../src/ArsyVault.sol";
import {INonfungiblePositionManager, ISwapRouter02} from "../src/Interfaces.sol";

/// @notice Robinhood Chain addresses from the dev brief, checked onchain on 22 Dec 2026.
library Rhc {
    address constant USDG = 0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168;
    address constant NPM = 0x73991a25C818Bf1f1128dEAaB1492D45638DE0D3;
    address constant ROUTER = 0xCaf681a66D020601342297493863E78C959E5cb2;

    function pools() internal pure returns (address[7] memory p, address[7] memory f) {
        address ant = 0x2CE18e8D24018b6d25FD8d920FB4A9915f3a233f;
        address crcl = 0x6652eDf64bA3731C4F2D3ce821A0Fb1f1f6b482a;
        address mu = 0x425EEFdCf05ed6526C3cE61Af99429A228a6d596;
        address spcx = 0xB265810950ba6c5C0Ff821c9963014a56fD8Bffb;
        address nvda = 0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15;
        p = [
            0x75aE79FD767A7cC410AB4EED13f8d3498e878d6A,
            0x654E4143e82a5824445Ade0824351C2A9ACD95a8,
            0xd057B1Bc54917855BBee58eAd58647f47caB35E5,
            0xc61284332117c3FB23A2A56cceFFD07F7aF60029,
            0xEb07d9587eFD1778dFb9c385Ec43EF6d5F9fE401,
            0xd4EB21209C4D6093f80B5b84f5C45cc093EA14a3,
            0xB944cec30Bd4175855215D767ADC81F39e5f7E2B
        ];
        f = [ant, crcl, mu, spcx, spcx, nvda, nvda];
    }
}

/// @notice Deploys and whitelists. Set OWNER, KEEPER, TREASURY. Starts allowlisted with a small cap.
contract Deploy is Script {
    function run() external returns (ArsyVault vault) {
        address owner = vm.envAddress("OWNER");
        address keeper = vm.envAddress("KEEPER");
        address treasury = vm.envAddress("TREASURY");
        uint256 cap = vm.envOr("DEPOSIT_CAP", uint256(1_000e6));

        vm.startBroadcast();
        require(msg.sender == owner, "broadcast with the owner key");
        vault = new ArsyVault(
            IERC20(Rhc.USDG),
            INonfungiblePositionManager(Rhc.NPM),
            ISwapRouter02(Rhc.ROUTER),
            owner,
            keeper,
            treasury,
            1_000,
            cap
        );
        (address[7] memory p, address[7] memory f) = Rhc.pools();
        for (uint256 i; i < 7; i++) {
            vault.setPool(p[i], f[i], true);
        }
        vault.setAllowed(owner, true);
        vm.stopBroadcast();
        console.log("ArsyVault", address(vault));
    }
}
