import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER } from '../objects/partner-tier-task-template.object';
import { PARTNER_TIER_UNIVERSAL_IDENTIFIER } from '../objects/partner-tier.object';
import { PARTNER_TIERS_ON_TEMPLATE_FIELD_ID, TASK_TEMPLATE_ON_TIER_FIELD_ID } from './task-template-on-tier.field';

export default defineField({
  universalIdentifier: PARTNER_TIERS_ON_TEMPLATE_FIELD_ID,
  objectUniversalIdentifier: PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'partnerTiers',
  label: 'Partner Tiers',
  icon: 'IconAward',
  relationTargetObjectMetadataUniversalIdentifier: PARTNER_TIER_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: TASK_TEMPLATE_ON_TIER_FIELD_ID,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
