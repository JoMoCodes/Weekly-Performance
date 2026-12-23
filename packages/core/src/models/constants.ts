// Names and fixed lists the rest of the core shares.

// ------------------------------------------------------------- qualifications

export const QUAL_EDV = 'EDV';
export const QUAL_STEP_VAN = 'Step Van';
export const QUAL_CDV = 'CDV';
export const QUAL_DOT = 'DOT';
export const QUAL_STANDARD = 'Standard Parcel';
export const QUAL_HELPER = 'AMZL_HELPER';

/** Short badges for the compact "Vans" column. */
export const QUAL_BADGES = [
  [QUAL_CDV, 'CDV'],
  [QUAL_EDV, 'EDV'],
  [QUAL_STEP_VAN, 'SV'],
  [QUAL_DOT, 'DOT'],
] as const;

/** An ID inside this many days is worth flagging before it bites. */
export const ID_EXPIRY_WARNING_DAYS = 45;
