// Fictional speed of the fleet's expanding survey front, in units of c.
// The first discoveries are fractions of 10^-24 percent. Logarithmic
// milestones keep those visible before the final intergalactic acceleration.
export function cruiseSpeed(probes: number, speed: number, navigation: number, percent: number) {
  if (!(probes >= 1 && speed > 0 && navigation > 0)) return 0;
  const progress = Math.max(0, Math.min(100, percent));
  const survey = Math.log10(1 + progress * 1e24) / 26;
  const drive = Math.sqrt(speed) * Math.pow(navigation, .25);
  return .002 * drive * 10 ** (survey * 5 + 2 * Math.sqrt(progress / 100));
}
