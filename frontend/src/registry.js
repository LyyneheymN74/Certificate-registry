import { Contract, JsonRpcProvider, sha256 } from "ethers";

const sepolia = import.meta.env.MODE === "sepolia";
export const chainId = sepolia ? 11155111 : 31337;
export const networkName = sepolia ? "Ethereum Sepolia" : "Hardhat Local";
export const rpc = sepolia
  ? (import.meta.env.VITE_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com")
  : "http://127.0.0.1:8545";
const abi = [
  "function issuer() view returns (address)",
  "function getStatus(bytes32) view returns (uint8)",
  "function registerCertificate(bytes32)",
  "function revokeCertificate(bytes32)"
];

async function localConfig() {
  const response = await fetch("/registry.json", { cache: "no-store" });
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) throw Error("Deploy the registry to the local node first.");
  return response.json();
}

export async function openRegistry() {
  const config = sepolia
    ? { address: import.meta.env.VITE_SEPOLIA_REGISTRY_ADDRESS, abi, chainId }
    : await localConfig();

  if (!config.address) throw Error("Set the deployed registry address and restart the portal.");
  const provider = new JsonRpcProvider(rpc, undefined, { batchMaxCount: 1 });

  if (Number((await provider.getNetwork()).chainId) !== chainId || config.chainId !== chainId ||
    await provider.getCode(config.address) === "0x") throw Error("Check the selected network and registry deployment.");
  return new Contract(config.address, config.abi, provider);
}

export async function fingerprintPdf(file) {
  return sha256(new Uint8Array(await file.arrayBuffer()));
}

export function getIssuer(contract) {
  return contract.issuer();
}

export async function getCertificateStatus(contract, hash, blockNumber) {
  if (blockNumber === undefined) {
    return Number(await contract.getStatus(hash));
  }

  return Number(await contract.getStatus(hash, { blockTag: blockNumber }));
}

export function submitCertificateTransaction(contract, signer, action, hash) {
  const writer = contract.connect(signer); // button selects registerCertificate or revokeCertificate. MetaMask asks the issuer to sign.
  
  return writer[action](hash);
}
