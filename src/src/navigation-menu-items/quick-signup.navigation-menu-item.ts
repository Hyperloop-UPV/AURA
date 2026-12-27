import {
  defineNavigationMenuItem,
  NavigationMenuItemType,
} from 'twenty-sdk/define';

import { QUICK_SIGNUP_PAGE_LAYOUT_UNIVERSAL_IDENTIFIER } from '../page-layouts/quick-signup.page-layout';

export default defineNavigationMenuItem({
  universalIdentifier: 'dfc1bd0f-d0dd-4972-9ad0-f469af433839',
  name: 'Alta rápida',
  icon: 'IconBuildingPlus',
  color: 'green',
  position: -1,
  type: NavigationMenuItemType.PAGE_LAYOUT,
  pageLayoutUniversalIdentifier: QUICK_SIGNUP_PAGE_LAYOUT_UNIVERSAL_IDENTIFIER,
});
