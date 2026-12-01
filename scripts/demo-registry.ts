import { network } from "hardhat";
import { sha256, stringToHex } from "viem";

const { viem } = await network.create({ network: "hardhatMainnet" });
const client = await viem.getPublicClient();
const [issuer, employer] = await viem.getWalletClients();
const registry = await viem.deployContract("CertificateRegistry");
const fingerprint = sha256(stringToHex("Sample course certificate"));
const states = ["Unregistered", "Active", "Revoked"];

async function showStatus(label: string) {
  const state = await registry.read.getStatus([fingerprint], { account: employer.account });
  console.log(label, states[state]);
}

console.log("Local registry:", registry.address);
console.log("Issuer:", await registry.read.issuer());
console.log("Sample fingerprint:", fingerprint);
await showStatus("Before registration:");
const registration = await registry.write.registerCertificate([fingerprint], { account: issuer.account });
await client.waitForTransactionReceipt({ hash: registration });
await showStatus("After issuer registers:");

await viem.assertions.revertWith(
  registry.write.revokeCertificate([fingerprint], { account: employer.account }),
  "Only the issuer can do this",
);
await showStatus("Employer revocation rejected. Status:");

const revocation = await registry.write.revokeCertificate([fingerprint], { account: issuer.account });
await client.waitForTransactionReceipt({ hash: revocation });
await showStatus("After issuer revokes:");
