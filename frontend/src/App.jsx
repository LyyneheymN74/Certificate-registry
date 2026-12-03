import React, { useEffect, useState } from "react";
import { getWalletSigner } from "./wallet.js";
import {
  networkName,
  openRegistry,
  fingerprintPdf,
  getIssuer,
  getCertificateStatus,
  submitCertificateTransaction,
} from "./registry.js";
import "./style.css";

const labels = ["No matching record", "Registered and active", "Revoked"];

export default function App() {
  const [file, setFile] = useState(null), [status, setStatus] = useState(null);
  const [account, setAccount] = useState(""), [issuer, setIssuer] = useState("");
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [txHash, setTxHash] = useState("");
  const wallet = window.ethereum;

  useEffect(() => {
    if (!wallet) return;
    const reset = () => { setAccount(""); setIssuer(""); };
    wallet.on?.("accountsChanged", reset); wallet.on?.("chainChanged", reset);
    return () => { wallet.removeListener?.("accountsChanged", reset); wallet.removeListener?.("chainChanged", reset); };
  }, [wallet]);

  async function act(action) {
    setBusy(true); setMessage(""); setTxHash("");
    let confirmed = false;

    try {
      if (action !== "connect") setStatus(null);

      const contract = await openRegistry();

      if (action === "verify") {
        // anyone can check a PDF. Only its fingerprint goes to the registry
        const hash = await fingerprintPdf(file);
        setStatus(await getCertificateStatus(contract, hash));
        return;
      }

      // ethers.js requests a signed transaction
      const signer = await getWalletSigner(wallet, action === "connect");
      const who = await signer.getAddress();
      const centre = await getIssuer(contract);

      setAccount(who);
      setIssuer(centre);

      if (who.toLowerCase() !== centre.toLowerCase()) {
        throw Error("Select the issuer account in MetaMask.");
      }

      if (action === "connect") {
        setMessage("Issuer wallet connected.");
        return;
      }

      const hash = await fingerprintPdf(file);
      setMessage("Confirm the transaction in MetaMask.");

      const tx = await submitCertificateTransaction(contract, signer, action, hash);
      setTxHash(tx.hash);
      setMessage("Transaction pending…");

      // pending hash, then refresh the status once Sepolia confirms the transaction.
      const receipt = await tx.wait();
      confirmed = true;

      setStatus(await getCertificateStatus(contract, hash, receipt.blockNumber));
      setMessage(
        action === "registerCertificate"
          ? "Registration confirmed."
          : "Revocation confirmed."
      );
    } catch (e) {
      const rejected = e.code === 4001 || e.code === "ACTION_REJECTED";
      setMessage(confirmed ? "Transaction confirmed. Check status again to refresh." : rejected ? "Request cancelled in wallet." : (e.reason || e.shortMessage || e.message || "Connection failed."));
    } finally { setBusy(false); }
  }

  return <main><header>Certificate registry <span>{networkName}</span></header>
    <h1>Verify a certificate</h1><p>Select the original PDF to check its registration with the issuing centre.</p>

    <section><label htmlFor="pdf">Certificate PDF</label>
      <input id="pdf" type="file" accept="application/pdf,.pdf" disabled={busy} onChange={e => { setFile(e.target.files[0] || null); setStatus(null); setMessage(""); setTxHash(""); }} />
      <small>The file stays in your browser. Only its fingerprint is used for the lookup.</small>
      <button disabled={!file || busy} onClick={() => act("verify")}>Check status</button>
      {status !== null && <output aria-live="polite">{labels[status]}</output>}</section>

    <section><h2>Issuer controls</h2><p>Register a new certificate or revoke an active record.</p>
      <button disabled={busy} onClick={() => act("connect")}>Connect MetaMask</button>
      {account && <small>Connected account: {account}</small>}
      {/* Demo: React shows these buttons when the connected address matches the issuer. */}
      {account && account.toLowerCase() === issuer.toLowerCase() && <div><button disabled={!file || busy} onClick={() => act("registerCertificate")}>Register PDF</button>
        <button disabled={!file || busy} onClick={() => { if (window.confirm("Permanently revoke the certificate for " + file.name + "?")) act("revokeCertificate"); }}>Revoke PDF</button></div>}</section>
    
    <aside aria-live="polite">{message}{txHash && <small>Transaction: {txHash}</small>}</aside>
  </main>;
}

