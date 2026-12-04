// Converts a secret into a bcrypt hash, a one-way value that cannot be decoded directly.
// Saving this value instead of the original protects passwords and confirmation codes.
import bcrypt from "bcrypt";

export const hashString = async (useValue) => {
    const salt = await bcrypt.genSalt(10);
  
    const hashedpassword = await bcrypt.hash(useValue, salt);
    return hashedpassword;
};