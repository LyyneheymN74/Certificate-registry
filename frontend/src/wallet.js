import { BrowserProvider } from "ethers";
import { chainId, networkName, rpc } from "./registry.js";

export async function getWalletSigner(wallet, requestConnection) {
  if (!wallet) {
    throw new Error("Open this page in a browser with MetaMask installed.");
  }

  if (requestConnection) {
    await wallet.request({ method: "eth_requestAccounts" }); // connect MetaMask asks to access the account

    const hexChainId = "0x" + chainId.toString(16);

    try {
      await wallet.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: hexChainId }],
      });
    } catch (error) {
      if (error.code !== 4902) throw error;

      await wallet.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: hexChainId,
          chainName: networkName,
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: [rpc],
        }],
      });
    }
  }

  const browser = new BrowserProvider(wallet);

  if ((await browser.getNetwork()).chainId !== BigInt(chainId)) {
    throw new Error("Select " + networkName + " in MetaMask.");
  }

  return browser.getSigner();
}
