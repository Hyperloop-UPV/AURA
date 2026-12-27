import { definePageLayout, PageLayoutTabLayoutMode } from 'twenty-sdk/define';

import { QUICK_SIGNUP_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from '../front-components/quick-signup.front-component';

export const QUICK_SIGNUP_PAGE_LAYOUT_UNIVERSAL_IDENTIFIER =
  '57c5ae56-f64c-4cca-b85d-6c9984d8340d';

export default definePageLayout({
  universalIdentifier: QUICK_SIGNUP_PAGE_LAYOUT_UNIVERSAL_IDENTIFIER,
  name: 'Alta rápida',
  type: 'STANDALONE_PAGE',
  tabs: [
    {
      universalIdentifier: '55f5fac8-1500-49d0-a789-1a210c563898',
      title: 'Alta rápida',
      position: 0,
      icon: 'IconBuildingPlus',
      layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
      widgets: [
        {
          universalIdentifier: '049d9452-a5d8-4bdb-a829-6bab3b8478db',
          title: 'Alta rápida',
          type: 'FRONT_COMPONENT',
          gridPosition: { row: 0, column: 0, rowSpan: 12, columnSpan: 12 },
          configuration: {
            configurationType: 'FRONT_COMPONENT',
            frontComponentUniversalIdentifier:
              QUICK_SIGNUP_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
          },
        },
      ],
    },
  ],
});
