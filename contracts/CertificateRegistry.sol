pragma solidity ^0.8.34;

contract CertificateRegistry {
    enum Status { Unregistered, Active, Revoked }

    address public immutable issuer;
    mapping(bytes32 => Status) private certificates;
    
    event CertificateRegistered(bytes32 indexed certificateHash);
    event CertificateRevoked(bytes32 indexed certificateHash);

    function registerCertificate(bytes32 certificateHash) external onlyIssuer {
        require(
            certificates[certificateHash] == Status.Unregistered,
            "Certificate already registered"
        );

        certificates[certificateHash] = Status.Active;
        emit CertificateRegistered(certificateHash);
    }

    function revokeCertificate(bytes32 certificateHash) external onlyIssuer {
        require(
            certificates[certificateHash] == Status.Active,
            "Certificate must be active to revoke"
        );

        certificates[certificateHash] = Status.Revoked;
        emit CertificateRevoked(certificateHash);
    }

    constructor() {
        issuer = msg.sender;
    }

    modifier onlyIssuer() {
        require(msg.sender == issuer, "Only the issuer can do this");
        _;
    }

    function getStatus(bytes32 certificateHash) external view returns (Status) {
        return certificates[certificateHash];
    }
}