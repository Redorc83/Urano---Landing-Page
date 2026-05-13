import { inAppWallet, createWallet } from "thirdweb/wallets";

/**
 * Wallets shown in the connect modal, ordered for non-crypto-friendly UX.
 *
 * 1. In-app wallet (email / Google / Apple / phone – no extension needed)
 * 2. Coinbase Smart Wallet (beginner-friendly, built-in fiat on-ramp)
 * 3. MetaMask (most popular browser wallet)
 * 4. WalletConnect (300+ mobile wallets)
 * 5. Rainbow
 * 6. Trust Wallet
 * 7. Phantom
 * 8. Zerion
 */
export const wallets = [
  inAppWallet({
    auth: {
      options: ["google", "apple", "email", "phone"],
    },
  }),
  createWallet("com.coinbase.wallet", {
    walletConfig: { options: "smartWalletOnly" },
  }),
  createWallet("io.metamask"),
  createWallet("com.trustwallet.app"),
  createWallet("io.rabby"),
  createWallet("me.rainbow"),
  createWallet("app.phantom"),
  createWallet("io.zerion.wallet"),
];
