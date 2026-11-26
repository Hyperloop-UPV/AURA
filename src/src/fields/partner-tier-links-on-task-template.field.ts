import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER } from '../objects/partner-tier-task-template.object';
import {
  PARTNER_TIER_LINKS_ON_TEMPLATE_FIELD_ID,
  PARTNER_TIER_ON_TEMPLATE_LINK_FIELD_ID,
  PARTNER_TIER_TASK_TEMPLATE_LINK_UNIVERSAL_IDENTIFIER,
  TEMPLATE_ON_PARTNER_TIER_LINK_FIELD_ID,
} from '../objects/partner-tier-task-template-link.object';

export default defineField({
  universalIdentifier: PARTNER_TIER_LINKS_ON_TEMPLATE_FIELD_ID,
  objectUniversalIdentifier:
    PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'partnerTiers',
  label: 'Partner Tiers',
  icon: 'IconAward',
  relationTargetObjectMetadataUniversalIdentifier:
    PARTNER_TIER_TASK_TEMPLATE_LINK_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier:
    TEMPLATE_ON_PARTNER_TIER_LINK_FIELD_ID,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
    junctionTargetFieldUniversalIdentifier:
      PARTNER_TIER_ON_TEMPLATE_LINK_FIELD_ID,
  },
});
