export interface ServiceStatus {
  firebase: 'up' | 'not_set_up' | 'offline';
  database: 'up' | 'rules_missing' | 'not_created' | 'offline' | 'unknown';
}
