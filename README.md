# Blockchain-Based Certificate Verification System

A training centre registers a PDF certificate by its SHA-256 fingerprint. A student shares the original PDF with an employer, who selects it in the portal to check whether the centre still recognizes it. The browser computes the fingerprint locally. The registry stores the fingerprint and its status, while the PDF stays with its holder.

**Author:** Nguyen Dinh Nguyen (10423082), Vietnamese-German University.

## Try the Sepolia deployment

The registry is deployed on Ethereum Sepolia (chain ID `11155111`). The instructions below start the React website on your computer and connect it to that existing contract. Public verification requires an internet connection and the certificate file. A wallet is required only for issuer actions.

| Deployment detail | Value |
| --- | --- |
| Registry | [0x0a07819e621d1ef1f452583613bc5900dcfc2d5c](https://sepolia.etherscan.io/address/0x0a07819e621d1ef1f452583613bc5900dcfc2d5c) |
| Authorized issuer | `0x740122b7018a0051e896273b50c84e65a953fbdd` |
| Deployment evidence | [Successful contract creation on Sepolia Etherscan](https://sepolia.etherscan.io/tx/0x5316a9eca21b6e6c3c0de527d3aa100367091d3b6807620f321694fcc93972d2) |

Use **Node.js 24 with npm**. Run the following in PowerShell from the project root (the `App` folder containing `hardhat.config.ts`). For a fresh copy:

```powershell
npm --prefix frontend ci --include=dev
'VITE_SEPOLIA_REGISTRY_ADDRESS=0x0a07819e621d1ef1f452583613bc5900dcfc2d5c' | Set-Content frontend/.env.sepolia.local
npm --prefix frontend run dev -- --mode sepolia --port 5175
```

Open [the portal on your computer](http://127.0.0.1:5175/) and look for **Ethereum Sepolia** in the header. On later visits, only the last command is needed. If the default public RPC endpoint is unavailable, add `VITE_SEPOLIA_RPC_URL=<browser-accessible Sepolia HTTPS endpoint>` on a separate line in the same file and restart Vite. All `VITE_` values are public to the browser.

### Verify a PDF as an employer

Choose the original PDF and click **Check status**.

| Result | Meaning |
| --- | --- |
| Registered and active | The issuer registered this exact fingerprint and the record is active. |
| Revoked | The issuer registered this fingerprint and later revoked it. |
| No matching record | This registry has no entry for these file bytes. Even resaving a PDF can change its fingerprint. |

A network error means the lookup could not be completed. The registry establishes what the issuer recorded. The employer still needs to establish who is presenting the certificate.

### Register or revoke as the issuer

Select a sample PDF, click **Connect MetaMask**, and select the issuer account on the indicated network. Choose **Register PDF** and approve the transaction in MetaMask. The portal displays its transaction hash, waits for confirmation, and reads the updated status. The issuer needs Sepolia test ETH for gas.

**Revoke PDF** permanently changes an active record to revoked. Use a disposable sample for demonstrations. An independent reviewer can exercise both issuer actions with their own local registry using the steps below.

## Run a local registry

Install the Hardhat dependencies from the project root with `npm ci --include=dev`. Git is needed for the locked Forge testing dependency. Install the frontend dependencies as shown above.

In **terminal 1**, start the local blockchain and keep it running:

```powershell
npx hardhat node --hostname 127.0.0.1
```

In **terminal 2**, deploy the registry and start the portal in local mode:

```powershell
npx hardhat run scripts/deploy-local.ts --network localhost
npm --prefix frontend run dev
```

Open [the local portal](http://127.0.0.1:5173/). The deployment script prints the issuer address and writes the contract address and ABI to `frontend/public/registry.json`. For issuer actions, use Hardhat account #0 in a dedicated MetaMask test wallet on chain `31337`, RPC `http://127.0.0.1:8545`, currency ETH. Hardhat's development keys are public and suitable only for this local network. Restarting the node clears its records. Run the deployment script again after a restart.

## How the implementation works

React passes the PDF fingerprint to Ethers.js. For verification, a JSON-RPC provider reads `getStatus` directly. For writes, MetaMask signs a transaction and the Solidity contract checks the caller. The constructor sets the deploying address as the immutable issuer.

| Contract function | Caller | Behaviour |
| --- | --- | --- |
| `registerCertificate(hash)` | Issuer | Changes an unregistered record to active and emits `CertificateRegistered`. |
| `getStatus(hash)` | Anyone | Returns the current status. A previously unseen hash defaults to unregistered. |
| `revokeCertificate(hash)` | Issuer | Changes an active record to revoked and emits `CertificateRevoked`. |

Both events index the fingerprint for history lookups. The contract rejects duplicate registrations and invalid transitions. A verifier can inspect this public history independently of the centre's website. The institution remains responsible for deciding which certificates to issue and for securing its issuer key.

## Tests and demonstration

Run from the project root after installing Hardhat dependencies:

```powershell
npx hardhat test solidity contracts/CertificateRegistry.t.sol
npx hardhat run scripts/demo-registry.ts
```

The registry suite contains six tests covering the lifecycle and events, issuer-only writes, duplicate registration, revoking an unknown certificate, and finality of revocation. The demo deploys a fresh registry on a temporary local network. Its output follows one sample fingerprint from unregistered to active, shows an employer's rejected revocation, and ends with the issuer successfully revoking it.

## Deploy a separate registry to Sepolia

For a new issuer, use a dedicated test wallet funded with Sepolia test ETH. The existing deployment above is ready for verification. If you need your own contract, set the RPC URL and that wallet's private key at the **interactive Hardhat keystore prompts**:

```powershell
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy ignition/modules/CertificateRegistry.ts --network sepolia --deployment-id my-sepolia-registry
```

Use a fresh deployment ID for a new registry. Reuse that ID to resume an interrupted deployment. Confirm chain ID `11155111`, then put the **new contract address** in `frontend/.env.sepolia.local` and restart the portal. Keep private keys and recovery phrases out of the repository and frontend configuration.

To build the Sepolia website for static hosting, run `npm --prefix frontend run build -- --mode sepolia` after configuring its address. The output is in `frontend/dist/`.

## Source files

| File | Purpose |
| --- | --- |
| [CertificateRegistry.sol](contracts/CertificateRegistry.sol) | Registry state, issuer permissions, events and functions |
| [CertificateRegistry.t.sol](contracts/CertificateRegistry.t.sol) | Solidity unit tests |
| [main.jsx](frontend/src/main.jsx) | Starts React and renders the App component |
| [App.jsx](frontend/src/App.jsx) | Displays the portal and handles certificate selection, button clicks and status messages |
| [wallet.js](frontend/src/wallet.js) | Requests MetaMask account access, checks the selected network and gets the signer for issuer transactions |
| [registry.js](frontend/src/registry.js) | Connects to the registry, hashes PDFs, reads certificate status and submits registration or revocation transactions |
| [deploy-local.ts](scripts/deploy-local.ts) | Deploys or reuses a registry on the running local node |
| [CertificateRegistry.ts](ignition/modules/CertificateRegistry.ts) | Hardhat Ignition deployment module |
| [demo-registry.ts](scripts/demo-registry.ts) | Standalone local demonstration |
