"use client";
// Payment wallet balances read straight from Celo (public data, no access needed).
import { erc20Abi, formatUnits } from "viem";
import { TOKENS } from "../celo/config";
import { publicClient } from "../celo/wallet";
import type { Balances } from "./rules";

export async function walletBalances(address: `0x${string}`): Promise<Balances | null> {
  try {
    const [u, n] = await Promise.all((["USDT", "cNGN"] as const).map((t) => publicClient.readContract({ address: TOKENS[t].address, abi: erc20Abi, functionName: "balanceOf", args: [address] })));
    return { USDT: Number(formatUnits(u, TOKENS.USDT.decimals)), cNGN: Number(formatUnits(n, TOKENS.cNGN.decimals)) };
  } catch {
    return null;
  }
}
