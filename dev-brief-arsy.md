# ARSY (`$ARSY`) — Dev Brief
**Auto-Rotating Stock Yield · Robinhood Chain (RHC)**

> Dokumen untuk developer. Data pool diambil dari DefiLlama Yields (`https://yields.llama.fi/pools`) pada dua snapshot: **21 Des 2026 ±17:49 WITA** (riset awal) dan **22 Des 2026 06:10 WITA** (pembaruan). Alamat kontrak diverifikasi lewat docs resmi dan RPC publik RHC pada 22 Des 2026.

---

## 1. Ringkasan Produk & Positioning

**ARSY (`$ARSY` — Auto-Rotating Stock Yield)** adalah vault yield di Robinhood Chain. User cukup deposit **USDG** satu kali. Vault lalu otomatis menempatkan dana sebagai concentrated liquidity di pool **Stock Token** Uniswap yang sedang menghasilkan fee tertinggi, memanen dan meng-compound fee, lalu **merotasi** dana ke pool lain saat ada pool yang fee-nya lebih tinggi.

**Bio X / narasi utama:**
> The first Auto-Rotating Stock Yield vault on Robinhood Chain. One USDG deposit. Auto-routed to top-fee stock pools. Paid in USDG or shares.

**Positioning:** *"The first Auto-Rotating Stock Yield vault on Robinhood Chain."*
Yang membedakan ARSY adalah **rotasi otomatis antar pool Stock Token dalam satu vault**. Pesaing yang ada sekarang memakai model satu vault per pool atau per posisi, jadi user harus memilih pool sendiri dan pindah manual.

### Pembeda dari pemain yang sudah ada

| Proyek | Model saat ini | Posisi ARSY |
|---|---|---|
| **Snuggle** ([DefiLlama](https://defillama.com/protocol/snuggle), [blog fee](https://snuggle.fi/blog/performance-fee-vs-flat-fee)) | Liquidity manager concentrated liquidity dengan auto-rebalance per posisi. TVL di RHC ±$4,50jt, sebagian berupa Stock Token. Performance fee 15% dari fee LP. | ARSY berupa **vault bersama ERC-4626**, cukup satu deposit USDG, lalu **rotasi antar pool**, bukan cuma mengatur range satu posisi. Fee ARSY 10%. |
| **Beefy** ([DefiLlama](https://defillama.com/protocol/beefy), [docs CLM](https://docs.beefy.finance/beefy-products/clm)) | Vault CLM auto-compound untuk pair Stock Token (NVDA-WETH, SPCX-USDG, CRCL-USDG, NVDA-USDG, dll.), dengan zap satu aset. Fee CLM maksimal 9,5% dari fee trading. | Beefy tetap **satu vault per pool**. ARSY memindahkan dana antar pool secara otomatis berdasarkan fee rate. |
| **TickerSpring** ([tickerspring.com](https://tickerspring.com/), [HoodScan](https://hoodscan.co/project/tickerspring)) | Vault terkelola per saham: deposit USDG, dapat share, likuiditas disuplai di pool saham Uniswap V3/V4. Deposan menerima 70% fee (protokol 30%), dan revenue protokol dipakai buyback-burn `$SPRING`. TVL ±$99rb. | ARSY tidak mengunci dana di satu pasar saham. Satu share ARSY **berpindah mengikuti pool Stock Token dengan fee tertinggi**. Fee ARSY 10%. |
| **EARN** ([docs](https://earnonhood.com/docs), [vault](https://earnonhood.com/vault)) | Vault Stock Token (NVDA, SPCX, SPY, GME, dll.) yang dikelola Steer/agent, dengan zap satu aset. Fee 15% dari fee LP. TVL ±$41rb. | EARN juga satu vault per market. ARSY menambahkan **mesin rotasi** dan **Mode Earn-in-Stock**. |
| **Perch** ([getperch.fun](https://getperch.fun/)) | Yield Stock Token lewat loop Morpho: deposit Stock Token, lalu yield dikembalikan ke saham yang sama. Status situs: "Preview". | Sumber yield ARSY adalah **fee trading LP**, bukan loop lending. Deposit ARSY memakai **USDG**. |

Catatan: Arrakis Modular dan vfat.io juga tercatat di RHC, tetapi bukan vault retail Stock Token. Arrakis fokus pada market making untuk penerbit token (isinya didominasi USDG/syrupUSDG), sedangkan vfat adalah alat kelola posisi LP.

---

## 2. Alur Pengguna & Mekanisme Inti

### 2.1 Deposit
1. User approve dan deposit **USDG** ke vault ERC-4626 ARSY.
2. Vault mencetak share token ERC-4626. Nama share: **`arsyUSDG`** (alternatif: `aUSDG`, keputusan Bos).
3. Harga share = total nilai aset vault (USDG idle + nilai posisi LP + fee yang belum dipanen) ÷ total share.

### 2.2 Auto-zap & masuk LP
1. Strategy membaca range target di pool aktif.
2. Sebagian USDG di-swap menjadi Stock Token pasangan sesuai rasio range, lewat Uniswap SwapRouter02 / Universal Router.
3. Kedua aset dimasukkan sebagai posisi concentrated liquidity lewat NonfungiblePositionManager (V3).
4. Sisa debu (dust) dicatat sebagai idle balance di vault.

### 2.3 Pool kandidat (data riil DefiLlama)
Semua APY di bawah berasal dari fee trading, tanpa reward. APY DefiLlama adalah rata-rata seluruh pool. Posisi dengan range sempit bisa menghasilkan fee rate berbeda.

| Pool | Venue / fee tier | TVL 21 Des | APY 21 Des | Rata-rata 30h 21 Des | TVL 22 Des | APY 22 Des | Rata-rata 30h 22 Des |
|---|---|---|---|---|---|---|---|
| USDG-ANT (Anthropic) | V3 · 0,05% | $1,02jt | 38,81% | 103,60% | $1,02jt | 100,79% | 102,49% |
| USDG-MU | V3 · 0,3% | $543rb | 28,87% | 64,03% | $527rb | 73,94% | 63,61% |
| USDG-CRCL | V3 · 0,3% | $1,72jt | 15,78% | 31,26% | $1,52jt | 34,62% | 31,07% |
| SPCX-USDG | V3 · 0,3% | $985rb | 11,41% | 56,19% | $785rb | 49,12% | 55,32% |
| SPCX-USDG | V3 · 0,05% | $1,14jt | 8,97% | 36,09% | $1,13jt | 31,36% | 35,57% |
| USDG-NVDA | V3 · 0,3% | $177rb | 29,02% | 53,73% | $170rb | 43,36% | 53,21% |
| USDG-NVDA | V3 · 0,05% | $1,72jt | 7,00% | 22,29% | $1,68jt | 17,93% | 22,00% |
| WETH-NVDA | V3 · 0,3% | $1,14jt | 77,12% | 272,08% | $1,15jt | 94,13% | 266,48% |
| WETH-NVDA | V3 · 0,05% | $1,41jt | 40,69% | 117,69% | $1,38jt | 49,18% | 115,52% |

Sumber: [DefiLlama Yields](https://defillama.com/yields?chain=Robinhood%20Chain), [Uniswap V3 RHC](https://defillama.com/protocol/uniswap-v3), [Uniswap V4 RHC](https://defillama.com/protocol/uniswap-v4).

Yang terlihat dari data: **pool dengan fee tertinggi berganti-ganti antar snapshot**. Contohnya USDG-ANT 0,05% naik dari 38,81% ke 100,79%, dan USDG-CRCL dari 15,78% ke 34,62%. Inilah dasar produk rotasi ARSY.

Catatan pool WETH-NVDA: pool ini berbasis WETH, bukan USDG, jadi butuh satu langkah swap tambahan (USDG ↔ WETH). Karena itu pool ini masuk **whitelist ekspansi**, bukan Rilis 1.

### 2.4 Harvest, compound & dua mode payout
Keeper memanen fee LP secara berkala. Dari fee yang dipanen, 10% dipotong sebagai performance fee (lihat bagian 3), sisanya adalah **net fee** milik deposan.

- **Mode Compound (default):** net fee dikonversi ke komposisi pool lalu dimasukkan kembali ke posisi LP. Nilai share naik. Saat withdraw, user menerima USDG. Mode ini sesuai bio *"Paid in USDG or shares"*.
- **Mode Earn-in-Stock:** user memilih Stock Token target (misalnya NVDA, SPY, QQQ). Net fee bagian user tersebut otomatis di-swap menjadi Stock Token target dan dicatat untuk user itu. User bisa klaim, atau dibiarkan terakumulasi. Pokok dan share tetap berjalan di vault seperti biasa.
  - Implementasi yang disarankan [ASUMSI desain]: vault tetap meng-compound semua fee, lalu bagian user Earn-in-Stock dibukukan sebagai klaim Stock Token yang didanai dari hasil panen berikutnya atau dari idle USDG. Dengan cara ini satu posisi LP tetap dipakai bersama tanpa dipecah per user.

Preferensi payout disimpan per alamat user dan bisa diganti kapan saja.

### 2.5 Rotasi pool (inti ARSY)
1. Keeper menghitung **fee rate** tiap pool di whitelist: fee yang dihasilkan per likuiditas dalam rentang 24 jam dan 7 hari.
2. Skor pool = gabungan fee rate 24 jam dan 7 hari, dikurangi estimasi biaya rotasi (swap + gas) [bobot: ASUMSI, dikalibrasi dari data historis].
3. Rotasi dijalankan hanya jika skor kandidat melebihi pool aktif dengan margin minimum, dan sudah lewat jeda minimum sejak rotasi terakhir [threshold: ASUMSI]. Tujuannya supaya rotasi tidak terlalu sering.
4. Langkah rotasi: harvest fee → tarik likuiditas dari pool lama → swap ke komposisi pool baru → mint posisi baru → catat event `Rotated(fromPool, toPool, ...)`.
5. Setiap rotasi tampil di Rotation Log frontend lengkap dengan link tx.

### 2.6 Withdraw
User redeem share ERC-4626. Vault menarik porsi likuiditas, mengubahnya menjadi USDG, lalu mengirim USDG ke user. Klaim Stock Token dari Mode Earn-in-Stock bisa diambil terpisah.

---

## 3. Model Bisnis & Fee

| Item | Ketentuan |
|---|---|
| Performance fee | **10% dari fee LP yang dipanen**. Tidak ada fee dari pokok. |
| Pembanding | Snuggle 15%, EARN 15%, TickerSpring 30% (deposan 70%), Beefy CLM maksimal 9,5%. |
| Pembagian performance fee `[ASUMSI]` | **70%** untuk buyback-burn `$ARSY` di Pons, **30%** untuk treasury operasional. |
| Deposit / withdraw fee | Tidak ada `[ASUMSI]`. |

Alur fee: harvest → Fee Splitter memotong 10% → 70% masuk kontrak Buyback (swap USDG → `$ARSY` di pool Pons, lalu burn) → 30% ke treasury. Setiap buyback dicatat sebagai event dan ditampilkan di Buyback Tracker.

---

## 4. Arsitektur Teknis & Integrasi

### 4.1 Jaringan Robinhood Chain
| Item | Nilai | Sumber |
|---|---|---|
| Chain ID | `4663` (testnet `46630`) | [docs RHC](https://docs.robinhood.com/chain/connecting/) |
| Gas token | ETH | [docs RHC](https://docs.robinhood.com/chain/connecting/) |
| Stack | Arbitrum L2 / Orbit | [docs RHC](https://docs.robinhood.com/chain/connecting/), [Uniswap deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| Block explorer | `robinhoodchain.blockscout.com` | [docs RHC](https://docs.robinhood.com/chain/connecting/) |
| RPC publik | `https://rpc.mainnet.chain.robinhood.com` (rate-limited) | [docs RHC](https://docs.robinhood.com/chain/connecting/) |
| RPC produksi | Alchemy (direkomendasikan), Chainstack, QuickNode, dll. | [docs RHC](https://docs.robinhood.com/chain/connecting/) |

### 4.2 Alamat kontrak eksternal
| Kontrak | Alamat | Sumber / status |
|---|---|---|
| USDG (6 desimal) | `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` | [docs RHC contracts](https://docs.robinhood.com/chain/contracts/) |
| WETH | `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73` | [docs RHC contracts](https://docs.robinhood.com/chain/contracts/) |
| UniswapV3Factory | `0x1f7d7550b1b028f7571e69a784071f0205fd2efa` | [Uniswap V3 deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| NonfungiblePositionManager (V3) | `0x73991a25c818bf1f1128deaab1492d45638de0d3` | [Uniswap V3 deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| SwapRouter02 | `0xcaf681a66d020601342297493863e78c959e5cb2` | [Uniswap V3 deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| QuoterV2 | `0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7` | [Uniswap V3 deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| Universal Router | `0x8876789976decbfcbbbe364623c63652db8c0904` | [Uniswap V3 deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| Permit2 | `0x000000000022D473030F116dDEE9F6B43aC78BA3` | [Uniswap V3 deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments) |
| V4 PoolManager | `0x8366a39cc670b4001a1121b8f6a443a643e40951` | [Uniswap V4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments) |
| V4 PositionManager | `0x58daec3116aae6d93017baaea7749052e8a04fa7` | [Uniswap V4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments) |
| V4 StateView | `0xf3334192d15450cdd385c8b70e03f9a6bd9e673b` | [Uniswap V4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments) |
| V4 Quoter | `0x8dc178efb8111bb0973dd9d722ebeff267c98f94` | [Uniswap V4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments) |
| ANT (Anthropic • Robinhood Token, 18 des.) | `0xbbb6c29bcc3a1028a2b54310df73f4f7a3bcb373` | `symbol()` via RPC RHC; cocok dengan underlyingTokens DefiLlama |
| NVDA (18 des.) | `0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC` | `symbol()` via RPC RHC |
| CRCL (18 des.) | `0xdF0992E440dD0be65BD8439b609d6D4366bf1CB5` | `symbol()` via RPC RHC |
| MU (18 des.) | `0xfF080c8ce2E5feadaCa0Da81314Ae59D232d4afD` | `symbol()` via RPC RHC |
| SPCX (18 des.) | `0x4a0E65A3EcceC6dBe60AE065F2e7bb85Fae35eEa` | `symbol()` via RPC RHC |
| SPY (18 des.) | `0x117cc2133c37B721F49dE2A7A74833232B3B4C0C` | `symbol()` via RPC RHC |
| QQQ (18 des.) | `0xd5f3879160bc7c32ebb4dc785f8a4f505888de68` | `symbol()` via RPC RHC |
| Pool V3 USDG-ANT 0,05% | `0x75ae79fd767a7cc410ab4eed13f8d3498e878d6a` | `getPool` di UniswapV3Factory via RPC RHC |
| Pool V3 USDG-CRCL 0,3% | `0x654e4143e82a5824445ade0824351c2a9acd95a8` | `getPool` via RPC RHC |
| Pool V3 USDG-MU 0,3% | `0xd057b1bc54917855bbee58ead58647f47cab35e5` | `getPool` via RPC RHC |
| Pool V3 SPCX-USDG 0,05% | `0xc61284332117c3fb23a2a56cceffd07f7af60029` | `getPool` via RPC RHC |
| Pool V3 SPCX-USDG 0,3% | `0xeb07d9587efd1778dfb9c385ec43ef6d5f9fe401` | `getPool` via RPC RHC |
| Pool V3 USDG-NVDA 0,05% | `0xd4eb21209c4d6093f80b5b84f5c45cc093ea14a3` | `getPool` via RPC RHC |
| Pool V3 USDG-NVDA 0,3% | `0xb944cec30bd4175855215d767adc81f39e5f7e2b` | `getPool` via RPC RHC |
| Pool V3 WETH-NVDA 0,3% | `0xc0be1cb0f674d9737c72b2a63fc542361185b807` | `getPool` via RPC RHC |
| Token `$ARSY` (Pons) | — | `[PERLU CEK]` setelah launch |
| Pool `$ARSY` di Pons untuk buyback | — | `[PERLU CEK]` setelah launch |
| Chainlink price feed tiap Stock Token | — | `[PERLU CEK]` di [docs RHC](https://docs.robinhood.com/chain/building-with-stock-tokens/) (halaman Oracles & Price Feeds) |

Catatan Stock Token: Stock Token adalah ERC-20 18 desimal dan punya `uiMultiplier()` (ERC-8056) untuk corporate action. Harga Chainlink sudah memperhitungkan multiplier ini. Lihat [Building with Stock Tokens](https://docs.robinhood.com/chain/building-with-stock-tokens/).

### 4.3 Smart contracts
1. **ArsyVault (ERC-4626)**
   - Aset dasar USDG. Share `arsyUSDG`.
   - Fungsi `deposit`, `mint`, `withdraw`, `redeem`, dan `totalAssets()` yang menjumlahkan idle USDG, nilai posisi LP, dan fee yang belum dipanen.
   - Menyimpan preferensi payout per user (Compound / Earn-in-Stock + token target).
2. **Strategy / Position Manager**
   - Adapter V3: mint, increase, decrease, collect lewat NonfungiblePositionManager, dan swap lewat SwapRouter02 / Universal Router.
   - Interface adapter dibuat umum (`IVenueAdapter`) supaya adapter V4 (PositionManager + PoolManager) bisa ditambahkan di Rilis 4 tanpa mengubah vault.
   - Whitelist pool yang boleh dipakai, bisa ditambah oleh admin.
3. **Rotation Controller**
   - Menerima instruksi rotasi dari keeper, lalu menjalankan urutan harvest → exit → swap → enter secara atomik dalam satu transaksi.
   - Emit event `Rotated`.
4. **Payout Router**
   - Mode Compound: meneruskan net fee ke Strategy untuk di-compound.
   - Mode Earn-in-Stock: swap net fee bagian user ke Stock Token target, lalu mencatat klaim user.
5. **Fee Splitter & Buyback**
   - Memotong performance fee 10%, lalu membagi 70/30 `[ASUMSI]`.
   - Buyback: swap USDG → `$ARSY` di pool Pons, lalu kirim ke alamat burn. Emit event `Buyback(usdgSpent, arsyBought, arsyBurned)`.

### 4.4 Off-chain Keeper / Bot
- **Data:** baca state pool (slot0, liquidity, fee growth) lewat RPC/archive, ditambah volume dan fee 24 jam/7 hari dari indexer atau DefiLlama sebagai pembanding.
- **Tugas:**
  - Harvest + compound berkala, atau saat fee terkumpul melewati ambang [ASUMSI].
  - Cek status range. Jika posisi keluar range, rebalance range di pool yang sama.
  - Hitung skor rotasi dan panggil Rotation Controller jika syarat terpenuhi.
  - Jalankan buyback `$ARSY` secara berkala dari saldo Fee Splitter.
  - Proses payout Earn-in-Stock untuk user yang memilih mode itu.
- **Output:** semua aksi onchain, sehingga bisa diverifikasi lewat explorer.

### 4.5 Frontend & Indexer
Indexer membaca event vault, strategy, rotation, payout, dan buyback, lalu menyajikannya lewat API.

Tiga tampilan inti:
1. **Deposit / Withdraw + toggle Payout Mode**
   - Input jumlah USDG, preview share yang diterima, tombol deposit/withdraw.
   - Toggle **Compound (USDG)** atau **Earn-in-Stock**, dengan pilihan token target (NVDA / SPY / QQQ / lainnya).
   - Posisi user: jumlah share, nilai dalam USDG, dan klaim Stock Token.
2. **Active Pool & Rotation Log**
   - Pool aktif saat ini, range posisi, status in-range, dan fee rate 24 jam/7 hari tiap pool whitelist.
   - Riwayat rotasi, rebalance, dan harvest, masing-masing dengan link tx ke `robinhoodchain.blockscout.com`.
3. **Stats & Buyback Tracker**
   - TVL, harga share dan grafiknya, total fee LP yang dipanen, total fee yang dibagikan ke deposan.
   - Total `$ARSY` yang dibeli dan di-burn, dengan daftar tx buyback.

**Arah Layout & Referensi UI:**
- **Kerangka utama:** gunakan layout 2 kolom bergaya single-vault ERC-4626. Panel kanan (*sticky*) untuk Deposit/Withdraw + toggle **Compound (USDG)** vs **Earn-in-Stock**; panel kiri untuk grafik harga share/TVL serta tab **Active Pool & Rotation Log** dan **Stats & Buyback Tracker**.
- **Tema visual (Brand v4):** mode terang bergaya uang kertas / ukiran klasik dengan latar kertas `#FAFAF5` / `#FCFDF9`, tinta hijau tua `#224B33` / `#25532D`, aksen sage `#C5C9C2` / `#C8D3C6`, dan wordmark serif ARSY. Aset logo dan banner tersedia di `/workspace/arsy/brand/arsy-logo-v4.png` dan `/workspace/arsy/brand/arsy-banner-v4.png`.
- **Referensi protokol:**
  - [Morpho Vaults](https://app.morpho.org/) — struktur utama halaman single-vault (layout 2 kolom, grafik, alokasi aktif, dan log transaksi).
  - [Yearn V3](https://yearn.fi/v3) — tampilan satu vault dengan beberapa strategi/pool di belakangnya plus grafik harga share.
  - [Beefy Finance](https://app.beefy.finance/) — tampilan posisi CLM (status *in-range*, rentang harga aktif, dan riwayat harvest/compound).
  - [TickerSpring](https://tickerspring.com/) & [EARN](https://earnonhood.com/vault) — patokan lokal Robinhood Chain untuk alur deposit USDG ke Stock Token dan tracker buyback-burn.
  - [Spark](https://app.spark.fi/) & [Maple Finance](https://app.maple.finance/) — referensi UI DeFi mode terang yang bersih dan bernuansa finansial klasik/editorial.

### 4.6 Referensi teknis
- ERC-4626: https://eips.ethereum.org/EIPS/eip-4626
- Uniswap V3 NonfungiblePositionManager: https://docs.uniswap.org/contracts/v3/reference/periphery/NonfungiblePositionManager
- Uniswap V3 RHC deployments: https://developers.uniswap.org/docs/protocols/v3/deployments/v3-robinhood-chain-deployments
- Uniswap V4 deployments: https://developers.uniswap.org/docs/protocols/v4/deployments
- Robinhood Chain docs: https://docs.robinhood.com/chain/connecting/
- Stock Tokens: https://docs.robinhood.com/chain/building-with-stock-tokens/
- Pons: https://pons.family `[PERLU CEK URL resmi]`

---

## 5. Tahapan Eksekusi — Pola Rilis Tipis Lengo
Urutannya berdasarkan kapabilitas. Setiap rilis ditutup dengan bukti tx onchain yang bisa dipublikasikan.

### Rilis 1 — Core 1 Pool
- Deploy ArsyVault ERC-4626 + Strategy V3 + Fee Splitter.
- Vault aktif di **1 pool berbasis USDG**: **USDG-ANT 0,05%** (kandidat utama: APY 100,79% pada 22 Des, TVL ±$1,02jt) atau **USDG-CRCL 0,3%** (APY 34,62%, TVL ±$1,52jt). Pilihan final mengikuti data saat deploy.
- Pakai modal internal. Mode payout: Compound.
- **Bukti onchain:** tx deploy vault · tx deposit internal · tx mint posisi LP · tx harvest/compound pertama.

### Rilis 2 — Publik + Mode Earn-in-Stock
- Buka deposit USDG untuk publik.
- Aktifkan Payout Router dengan pilihan **Earn-in-Stock** (NVDA / SPY / QQQ).
- Frontend tampilan 1 (Deposit/Withdraw + toggle) dan tampilan awal Stats. Tampilkan grafik harga share.
- **Bukti onchain:** tx deposit user publik pertama · tx payout dalam Stock Token.

### Rilis 3 — Auto-Rotation Engine + Buyback `$ARSY`
- Tambahkan pool whitelist: **USDG-MU 0,3%**, **SPCX-USDG (0,05% / 0,3%)**, **USDG-NVDA (0,05% / 0,3%)**.
- Aktifkan Rotation Controller + keeper scoring, sehingga dana otomatis pindah ke pool dengan fee tertinggi.
- Nyalakan buyback-burn `$ARSY` di Pons dari 70% performance fee `[ASUMSI]`.
- Frontend tampilan 2 (Active Pool & Rotation Log) dan tampilan 3 (Buyback Tracker).
- **Bukti onchain:** tx rotasi antar pool · tx buyback `$ARSY`.

### Rilis 4 — Ekspansi
- Dukungan pool **Uniswap V4** lewat adapter V4 (kandidat data: V4 USDG-MU 0,05%, V4 USDG-ANT 0,25%).
- Pool berbasis WETH (misalnya WETH-NVDA) sebagai whitelist tambahan.
- **MCP endpoint** untuk AI agent: baca APY/pool aktif, deposit, withdraw, dan ganti payout mode.
- **Bukti onchain:** tx posisi LP di pool V4 · tx deposit lewat MCP.

---

## 6. Kriteria Keberhasilan Terukur
Semua angka target di bawah adalah **usulan `[ASUMSI]`** dan perlu dikunci oleh Bos.

| Rilis | Kriteria | Target usulan |
|---|---|---|
| Rilis 1 | Siklus penuh berjalan: deposit → LP → harvest → compound | 100% langkah punya tx publik |
| Rilis 1 | Harvest/compound berjalan rutin | Minimal 1× per hari `[ASUMSI]` |
| Rilis 1 | Harga share `arsyUSDG` naik dari fee yang di-compound | Tercatat naik di grafik onchain |
| Rilis 2 | Deposit publik | Ada deposan publik selain wallet internal |
| Rilis 2 | TVL awal setelah dibuka ke publik | ≥ $10.000 `[ASUMSI]` |
| Rilis 2 | Pemakaian Mode Earn-in-Stock | Ada minimal 1 payout Stock Token ke user |
| Rilis 3 | Rotasi otomatis | Minimal 1 rotasi antar pool tereksekusi otomatis oleh keeper, dengan tx publik |
| Rilis 3 | Jumlah pool whitelist aktif | ≥ 4 pool Stock Token |
| Rilis 3 | Buyback `$ARSY` | Buyback berjalan rutin dari performance fee, dengan total `$ARSY` burned tampil di tracker |
| Rilis 3 | TVL | ≥ $100.000 `[ASUMSI]`, sebagai pembanding: TickerSpring ±$99rb dan EARN ±$41rb per 21 Des |
| Semua | Transparansi | Semua harvest, rotasi, payout, dan buyback bisa dibuka lewat link tx explorer |

---

## 7. Keputusan Terbuka untuk Bos
1. Nama share token: `arsyUSDG` atau `aUSDG`?
2. Pool Rilis 1: USDG-ANT 0,05% atau USDG-CRCL 0,3%?
3. Pembagian performance fee 70% buyback-burn / 30% treasury `[ASUMSI]`: disetujui?
4. Mode Earn-in-Stock: hasil dibukukan sebagai klaim yang bisa diambil user, atau dikirim otomatis setiap harvest?
5. Daftar Stock Token target awal untuk Earn-in-Stock: NVDA, SPY, QQQ?
