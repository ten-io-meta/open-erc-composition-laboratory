// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.20;
import {ERC4626 as SolmateERC4626} from "solmate/src/tokens/ERC4626.sol";
import {ERC20 as SolmateERC20} from "solmate/src/tokens/ERC20.sol";
contract OECLSolmateVaultResearch is SolmateERC4626 {
constructor(address asset_) SolmateERC4626(SolmateERC20(asset_), "OECL Solmate Vault", "OES") {}
function totalAssets() public view override returns (uint256) {
  return asset.balanceOf(address(this));
}
}
