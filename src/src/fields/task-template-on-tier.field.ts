import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER } from '../objects/partner-tier-task-template.object';
import { PARTNER_TIER_UNIVERSAL_IDENTIFIER } from '../objects/partner-tier.object';

export const TASK_TEMPLATE_ON_TIER_FIELD_ID = 'fafea64c-9dbb-4611-858c-9faab69f2871';
export const PARTNER_TIERS_ON_TEMPLATE_FIELD_ID = 'cca51c2f-2d19-49d5-9702-0af5655a630f';

export default defineField({
  universalIdentifier: TASK_TEMPLATE_ON_TIER_FIELD_ID,
  objectUniversalIdentifier: PARTNER_TIER_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'taskTemplate',
  label: 'Task Template',
  icon: 'IconChecklist',
  relationTargetObjectMetadataUniversalIdentifier: PARTNER_TIER_TASK_TEMPLATE_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: PARTNER_TIERS_ON_TEMPLATE_FIELD_ID,
  isNullable: true,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.SET_NULL,
    joinColumnName: 'taskTemplateId',
  },
});
