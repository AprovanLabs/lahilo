# Generate a symmetrically encrypted file using GPG
# Used for encrypting the app signing key
gpg --quiet --armor --symmetric $1
