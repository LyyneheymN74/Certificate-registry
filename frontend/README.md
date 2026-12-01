# Certificate registry frontend

The React portal hashes a PDF in the browser and uses Ethers.js to read its status. MetaMask handles registration and revocation for the issuer.

- [Open the existing Sepolia registry from a fresh copy](../README.md#try-the-sepolia-deployment)
- [Run the portal with a local Hardhat registry](../README.md#run-a-local-registry)
- [Build the Sepolia frontend for static hosting](../README.md#deploy-a-separate-registry-to-sepolia)

Run the commands in the project README from the parent `App` folder. The [React entry point](src/main.jsx) contains both the public verification and issuer flows.
