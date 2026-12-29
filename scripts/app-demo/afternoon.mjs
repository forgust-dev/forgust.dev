/** A time zone where it is between four and five in the afternoon at `now`: a day that has begun, with most of
 *  it behind. `offset` is in minutes, ahead of UTC. */
export function afternoon(now) {
  let hours = 16 - now.getUTCHours();
  if (hours > 14) hours -= 24;
  if (hours < -12) hours += 24;
  // the names of these zones count the other way round
  return { id: hours === 0 ? 'Etc/GMT' : `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`, offset: hours * 60 };
}
