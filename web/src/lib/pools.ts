export type Pool = {
  id: string; llama: string; symbol: string; fee: number; name: string; ticker: string;
  address: `0x${string}`; apy: number; mean30d: number; tvl: number;
};

const make = (id: string, llama: string, symbol: string, fee: number, address: `0x${string}`, apy: number, mean30d: number, tvl: number): Pool => {
  const ticker = symbol.split("-").find((s) => s !== "USDG")!;
  return { id, llama, symbol, fee, address, apy, mean30d, tvl, ticker, name: `${symbol.replace("-", " / ")} ${fee}%` };
};

// Static figures are the 22 Dec 2026 DefiLlama snapshot from the dev brief, used only if the live feed fails.
export const POOLS: Pool[] = [
  make("ant-005", "a57de062-1749-50b6-9b40-c9aaecbfaf82", "USDG-ANT", 0.05, "0x75ae79fd767a7cc410ab4eed13f8d3498e878d6a", 100.79, 102.49, 1.02e6),
  make("crcl-03", "e74401f2-8313-5c09-9c8c-9beb7c4b1730", "USDG-CRCL", 0.3, "0x654e4143e82a5824445ade0824351c2a9acd95a8", 34.62, 31.07, 1.52e6),
  make("mu-03", "3b403a18-585c-5646-bb07-0933038afc0f", "USDG-MU", 0.3, "0xd057b1bc54917855bbee58ead58647f47cab35e5", 73.94, 63.61, 5.27e5),
  make("spcx-005", "acb87a69-cfdb-51e7-81f7-a12a8996bd6c", "SPCX-USDG", 0.05, "0xc61284332117c3fb23a2a56cceffd07f7af60029", 31.36, 35.57, 1.13e6),
  make("spcx-03", "e2128d1a-caff-55fe-b70e-9d11c0e1e237", "SPCX-USDG", 0.3, "0xeb07d9587efd1778dfb9c385ec43ef6d5f9fe401", 49.12, 55.32, 7.85e5),
  make("nvda-005", "8fdb2f46-3a43-5833-83b7-7fee55f9cd97", "USDG-NVDA", 0.05, "0xd4eb21209c4d6093f80b5b84f5c45cc093ea14a3", 17.93, 22.0, 1.68e6),
  make("nvda-03", "9a636c57-7c04-5eb7-8751-14343ca9a872", "USDG-NVDA", 0.3, "0xb944cec30bd4175855215d767adc81f39e5f7e2b", 43.36, 53.21, 1.7e5),
];
