// ログインから戻ってきた印。この印の付いた URL でだけ、ログインの前に書いた中身を送る（guest.ts）
export const RESUME = "resume";
export const resumeUrl = (key: string) => `${key}?${RESUME}`;
