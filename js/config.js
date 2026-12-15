export const URL = 'https://qaqwwxhxctwesajfocbc.supabase.co';
export const KEY = 'sb_publishable_ZxDPbPlky5cHY7kKt7g4fA_faBxTY_P';
export const PANEL_EMAIL = 'panel@f3p.okul';

export function mediaUrl(path) {
  return path ? URL + '/storage/v1/object/public/media/' + path.split('/').map(encodeURIComponent).join('/') : '';
}
