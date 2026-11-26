import {
  defineObject,
  FieldType,
  OnDeleteAction,
  RelationType,
} from 'twenty-sdk/define';
import { PARTNER_TIER_UNIVERSAL_IDENTIFIER } from './partner-tier.object';
import { PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER } from './partner-tier-task-template.object';

export const PARTNER_TIER_TASK_TEMPLATE_LINK_UNIVERSAL_IDENTIFIER =
  'd97e591a-3d03-47e9-9ca8-9644e3ee0ab1';
export const PARTNER_TIER_ON_TEMPLATE_LINK_FIELD_ID =
  'c1562a56-f1d5-4d00-b3d5-402b6bd6a2d2';
export const TEMPLATE_ON_PARTNER_TIER_LINK_FIELD_ID =
  'eb3a3a15-32cd-41ec-96ce-5430a220f7f0';
export const TEMPLATE_LINKS_ON_PARTNER_TIER_FIELD_ID =
  '530f28e6-03dc-4fdd-a5ee-6be1d71eb8e5';
export const PARTNER_TIER_LINKS_ON_TEMPLATE_FIELD_ID =
  '5071846a-9329-4cf0-9a8b-25f9ac88c4aa';

export default defineObject({
  universalIdentifier: PARTNER_TIER_TASK_TEMPLATE_LINK_UNIVERSAL_IDENTIFIER,
  nameSingular: 'partnerTierTaskTemplateLink',
  namePlural: 'partnerTierTaskTemplateLinks',
  labelSingular: 'Partner Tier Task Template Link',
  labelPlural: 'Partner Tier Task Template Links',
  icon: 'IconLink',
  fields: [
    {
      universalIdentifier: PARTNER_TIER_ON_TEMPLATE_LINK_FIELD_ID,
      type: FieldType.RELATION,
      name: 'partnerTier',
      label: 'Partner Tier',
      icon: 'IconAward',
      relationTargetObjectMetadataUniversalIdentifier:
        PARTNER_TIER_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier:
        TEMPLATE_LINKS_ON_PARTNER_TIER_FIELD_ID,
      universalSettings: {
        relationType: RelationType.MANY_TO_ONE,
        onDelete: OnDeleteAction.CASCADE,
        joinColumnName: 'partnerTierId',
      },
    },
    {
      universalIdentifier: TEMPLATE_ON_PARTNER_TIER_LINK_FIELD_ID,
      type: FieldType.RELATION,
      name: 'taskTemplate',
      label: 'Task Template',
      icon: 'IconChecklist',
      relationTargetObjectMetadataUniversalIdentifier:
        PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER,
      relationTargetFieldMetadataUniversalIdentifier:
        PARTNER_TIER_LINKS_ON_TEMPLATE_FIELD_ID,
      universalSettings: {
        relationType: RelationType.MANY_TO_ONE,
        onDelete: OnDeleteAction.CASCADE,
        joinColumnName: 'taskTemplateId',
      },
    },
  ],
});
