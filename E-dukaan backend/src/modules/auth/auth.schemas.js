const { z } = require('zod');

const email = z.string('Email is required').trim().toLowerCase().pipe(z.email('Enter a valid email address'));
const name = z.string('Name is required').trim().min(1, 'Name is required').max(60);
// bcrypt ignores everything after 72 bytes.
const password = z
  .string('Password is required')
  .min(8, 'Use at least 8 characters for your password')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Your password is too long');

const register = z.object({ firstName: name, lastName: z.string().trim().max(60).default(''), email, password });
const login = z.object({ email, password: z.string('Password is required').min(1, 'Password is required').max(200) });
const tokenBody = z.object({ token: z.string().min(1).max(200) });
const resetPassword = tokenBody.extend({ password });

module.exports = { email, name, password, register, login, tokenBody, resetPassword };
