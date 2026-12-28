import { SkillId, UnitType } from '@enums';

/** The skill a player needs to spawn a unit type; types not listed need none. */
export const UNIT_SKILL: Partial<Record<UnitType, SkillId>> = {
  [UnitType.RIDER]: SkillId.RIDING,
  [UnitType.KNIGHT]: SkillId.KNIGHTS,
  [UnitType.SWORDSMAN]: SkillId.SWORDSMAN,
  [UnitType.SHIELD]: SkillId.SHIELDS,
  [UnitType.ARCHER]: SkillId.ARCHER,
  [UnitType.CATAPULT]: SkillId.CATAPULT,
};
