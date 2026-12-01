import { network, artifacts } from "hardhat";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const { viem } = await network.create({ network: "localhost" });
const client = await viem.getPublicClient();
const chainId = await client.getChainId();
if (chainId !== 31337) throw new Error("Expected local Hardhat chain 31337.");
const artifact = await artifacts.readArtifact("CertificateRegistry");
const directory = new URL("../frontend/public/", import.meta.url);
const file = new URL("registry.json", directory);
await mkdir(directory, { recursive: true });
let registry;
try {
  const saved = JSON.parse(await readFile(file, "utf8"));
  const receipt = await client.getTransactionReceipt({ hash: saved.deployment });
  if (receipt.contractAddress?.toLowerCase() === saved.address.toLowerCase() &&
      await client.getCode({ address: saved.address }) &&
      saved.bytecode === artifact.bytecode) registry = saved;
} catch { /* First deployment or a restarted local node. */ }
if (!registry) {
  const { contract, deploymentTransaction } = await viem.sendDeploymentTransaction("CertificateRegistry");
  const receipt = await client.waitForTransactionReceipt({ hash: deploymentTransaction.hash });
  if (receipt.status !== "success") throw new Error("Deployment failed");
  registry = { address: contract.address, deployment: receipt.transactionHash, bytecode: artifact.bytecode };
}
await writeFile(file, JSON.stringify({ ...registry, chainId, abi: artifact.abi }, null, 2));
console.log("Frontend registry:", registry.address);
console.log("Issuer:", await client.readContract({ address: registry.address, abi: artifact.abi, functionName: "issuer" }));
