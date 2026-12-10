// 함께 가요の種類（/places と /map で共通）
export const KINDS = [['event', '🎉'], ['cafe', '☕'], ['walk', '🚶'], ['offleash', '🐕'], ['park', '🛝'], ['biz', '🏢']];
export const BIZ = [['funeral', '🕊'], ['grooming', '✂️'], ['hotel', '🏨'], ['vet', '🏥'], ['shop', '🛍'], ['training', '🎓'], ['cafe', '☕'], ['other', '✨']];
export const placeIcon = (p) => (p.kind === 'biz' ? (BIZ.find((b) => b[0] === p.biz) || BIZ[7])[1] : (KINDS.find((k) => k[0] === p.kind) || KINDS[0])[1]);
