// Checks a password or code against bcrypt, a one-way password-hashing method.
// This verifies the secret without storing its original readable value in the database.
import bcrypt from "bcrypt";

export const compareString = async (userPassword, password) => {
    const isMatch = await bcrypt.compare(userPassword, password);
    return isMatch;
};