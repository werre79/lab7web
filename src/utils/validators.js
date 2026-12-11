import { AppError } from '../middleware/errors.js';

const bad = (message) => new AppError(400, 'VALIDATION_ERROR', message);

export function validateName(value, { required }) {
  if (value === undefined) {
    if (required) throw bad('Field "name" is required');
    return undefined;
  }
  if (typeof value !== 'string') throw bad('Field "name" must be a string');
  const name = value.trim();
  if (name.length < 1 || name.length > 100) throw bad('Field "name" must be 1 to 100 characters');
  return name;
}

export function validateDescription(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw bad('Field "description" must be a string');
  if (value.length > 1000) throw bad('Field "description" must be at most 1000 characters');
  return value;
}

const MAX_INT4 = 2147483647;

export function parseId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d{0,9}$/.test(raw) || Number(raw) > MAX_INT4) {
    throw bad('Parameter "id" must be a positive integer');
  }
  return Number(raw);
}
