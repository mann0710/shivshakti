// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Some libraries need TextEncoder, which jsdom doesn't provide.
import { TextEncoder, TextDecoder } from 'util';
Object.assign(global, { TextEncoder, TextDecoder });

// New rows get their id in the browser (crypto.randomUUID), which jsdom lacks.
if (!globalThis.crypto?.randomUUID) Object.assign(global, { crypto: require('crypto').webcrypto });
