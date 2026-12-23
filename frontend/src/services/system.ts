import type { Readiness } from '@/types/system';
import { request } from './api';

/** The server answers 503, with the same body, when one of its services is down. */
export const fetchReadiness = () => request<Readiness>('/health/ready', { accept: [503] });
