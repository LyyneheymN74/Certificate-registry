import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {BrowserProvider, Contract, JsonRpcProvider, sha256} from "ethers";
import "./style.css";

const sepolia = import.meta.env.MODE === "sepolia";
const chainId = sepolia ? 11155111 : 31337;
const networkName = sepolia ? "Ethereum Sepolia" : "Hardhat Local";
const rpc = sepolia
  ? (import.meta.env.VITE_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com")
  : "http://127.0.0.1:8545";
const abi = [
  "function issuer() view returns (address)",
  "function getStatus(bytes32) view returns (uint8)",
  "function registerCertificate(bytes32)",
  "function revokeCertificate(bytes32)"
];
const labels = ["No matching record", "Registered and active", "Revoked"];
async function localConfig() {
  const response = await fetch("/registry.json", {cache:"no-store"});
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) throw Error("Deploy the registry to the local node first.");
  return response.json();
}
async function openRegistry() {
  const config = sepolia
    ? { address: import.meta.env.VITE_SEPOLIA_REGISTRY_ADDRESS, abi, chainId }
    : await localConfig();
  if (!config.address) throw Error("Set the deployed registry address and restart the portal.");
  const provider = new JsonRpcProvider(rpc, undefined, {batchMaxCount:1});
  if (Number((await provider.getNetwork()).chainId) !== chainId || config.chainId !== chainId ||
      await provider.getCode(config.address) === "0x") throw Error("Check the selected network and registry deployment.");
  return new Contract(config.address, config.abi, provider);
}
function App() {
  const [file, setFile] = useState(null), [status, setStatus] = useState(null);
  const [account, setAccount] = useState(""), [issuer, setIssuer] = useState("");
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [txHash, setTxHash] = useState("");
  const wallet = window.ethereum;
  useEffect(() => {
    if (!wallet) return;
    const reset = () => { setAccount(""); setIssuer(""); };
    wallet.on?.("accountsChanged", reset); wallet.on?.("chainChanged", reset);
    return () => {wallet.removeListener?.("accountsChanged", reset); wallet.removeListener?.("chainChanged", reset);};
  }, [wallet]);
  async function act(action) {
    setBusy(true); setMessage(""); setTxHash("");
    let confirmed = false;
    try {
      if (action !== "connect") setStatus(null);
      const contract = await openRegistry();
      if (action === "verify") {
        const hash = sha256(new Uint8Array(await file.arrayBuffer()));
        setStatus(Number(await contract.getStatus(hash)));
        return;
      }
      if (!wallet) throw Error("Open this page in a browser with MetaMask installed.");
      if (action === "connect") {
        await wallet.request({method:"eth_requestAccounts"});
        try {await wallet.request({method:"wallet_switchEthereumChain", params:[{chainId:"0x"+chainId.toString(16)}]});}
        catch(e) {
          if (e.code !== 4902) throw e;
          await wallet.request({method:"wallet_addEthereumChain",params:[{chainId:"0x"+chainId.toString(16),chainName:networkName,nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:[rpc]}]});
        }
      }
      const browser = new BrowserProvider(wallet);
      if ((await browser.getNetwork()).chainId !== BigInt(chainId)) throw Error("Select "+networkName+" in MetaMask.");
      const signer = await browser.getSigner();
      const who = await signer.getAddress(), centre = await contract.issuer();
      setAccount(who); setIssuer(centre);
      if (who.toLowerCase() !== centre.toLowerCase()) throw Error("Select the issuer account in MetaMask.");
      if (action === "connect") {setMessage("Issuer wallet connected."); return;}
      const hash = sha256(new Uint8Array(await file.arrayBuffer()));
      const writer = contract.connect(signer);
      setMessage("Confirm the transaction in MetaMask.");
      const tx = await writer[action](hash);
      setTxHash(tx.hash); setMessage("Transaction pending…");
      const receipt = await tx.wait(); confirmed = true;
      setStatus(Number(await contract.getStatus(hash, {blockTag:receipt.blockNumber})));
      setMessage(action === "registerCertificate" ? "Registration confirmed." : "Revocation confirmed.");
    } catch(e) {
      const rejected = e.code === 4001 || e.code === "ACTION_REJECTED";
      setMessage(confirmed ? "Transaction confirmed. Check status again to refresh." : rejected ? "Request cancelled in wallet." : (e.reason || e.shortMessage || e.message || "Connection failed."));
    } finally {setBusy(false);}
  }
  return <main><header>Certificate registry <span>{networkName}</span></header>
    <h1>Verify a certificate</h1><p>Select the original PDF to check its registration with the issuing centre.</p>
    <section><label htmlFor="pdf">Certificate PDF</label>
    <input id="pdf" type="file" accept="application/pdf,.pdf" disabled={busy} onChange={e=>{setFile(e.target.files[0]||null);setStatus(null);setMessage("");setTxHash("");}}/>
    <small>The file stays in your browser. Only its fingerprint is used for the lookup.</small>
    <button disabled={!file||busy} onClick={()=>act("verify")}>Check status</button>
    {status!==null && <output aria-live="polite">{labels[status]}</output>}</section>
    <section><h2>Issuer controls</h2><p>Register a new certificate or revoke an active record.</p>
    <button disabled={busy} onClick={()=>act("connect")}>Connect MetaMask</button>
    {account && <small>Connected account: {account}</small>}
    {account && account.toLowerCase()===issuer.toLowerCase() && <div><button disabled={!file||busy} onClick={()=>act("registerCertificate")}>Register PDF</button>
    <button disabled={!file||busy} onClick={()=>{if(window.confirm("Permanently revoke the certificate for "+file.name+"?")) act("revokeCertificate");}}>Revoke PDF</button></div>}</section>
    <aside aria-live="polite">{message}{txHash && <small>Transaction: {txHash}</small>}</aside>
    </main>;
}
createRoot(document.getElementById("root")).render(<App/>);

