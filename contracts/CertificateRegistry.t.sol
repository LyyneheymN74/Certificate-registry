// SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;

import {Test} from "forge-std/Test.sol";
import {CertificateRegistry} from "./CertificateRegistry.sol";

contract CertificateRegistryTest is Test {
    CertificateRegistry registry;
    bytes32 immutable SAMPLE = sha256("sample certificate");
    address constant VERIFIER = address(0xBEEF);

    function setUp() public {
        // This test contract deploys the registry, so it acts as the centre.
        registry = new CertificateRegistry();
    }

    function test_CertificateLifecycle() public {
        assertEq(registry.issuer(), address(this));
        assertTrue(registry.getStatus(SAMPLE) == CertificateRegistry.Status.Unregistered);

        vm.expectEmit(true, false, false, true, address(registry));
        emit CertificateRegistry.CertificateRegistered(SAMPLE);
        registry.registerCertificate(SAMPLE);
        vm.prank(VERIFIER);
        assertTrue(registry.getStatus(SAMPLE) == CertificateRegistry.Status.Active);

        vm.expectEmit(true, false, false, true, address(registry));
        emit CertificateRegistry.CertificateRevoked(SAMPLE);
        registry.revokeCertificate(SAMPLE);
        vm.prank(VERIFIER);
        assertTrue(registry.getStatus(SAMPLE) == CertificateRegistry.Status.Revoked);
    }

    function test_OnlyIssuerCanRegister() public {
        vm.expectRevert("Only the issuer can do this");
        vm.prank(VERIFIER);
        registry.registerCertificate(SAMPLE);
    }

    function test_OnlyIssuerCanRevoke() public {
        registry.registerCertificate(SAMPLE);
        vm.expectRevert("Only the issuer can do this");
        vm.prank(VERIFIER);
        registry.revokeCertificate(SAMPLE);
    }

    function test_CannotRegisterTwice() public {
        registry.registerCertificate(SAMPLE);
        vm.expectRevert("Certificate already registered");
        registry.registerCertificate(SAMPLE);
    }

    function test_CannotRevokeUnknownCertificate() public {
        vm.expectRevert("Certificate must be active to revoke");
        registry.revokeCertificate(SAMPLE);
    }

    function test_RevocationIsFinal() public {
        registry.registerCertificate(SAMPLE);
        registry.revokeCertificate(SAMPLE);

        vm.expectRevert("Certificate must be active to revoke");
        registry.revokeCertificate(SAMPLE);
        vm.expectRevert("Certificate already registered");
        registry.registerCertificate(SAMPLE);
    }
}
