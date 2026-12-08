import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mobileAsset,adAsset,imageUrlAllowed,targetUrlAllowed,inCampaignWindow,middleAdPositions} from '../lib/ads/placements.ts';
test('old local ad paths and native mobile assets',()=>{assert.equal(adAsset('https://tvplusv2.vercel.app/ads/campagne-1-3.svg'),'/ads/campagne-1-3.svg');assert.equal(mobileAsset('/ads/campagne-1-3.svg'),'/ads/mobile/campagne-1-3.svg');assert.equal(mobileAsset('/ads/campagne-1-3.svg','https://example.com/mobile.webp'),'https://example.com/mobile.webp');});
test('secure links, schedule and separation',()=>{assert.ok(!targetUrlAllowed('javascript:alert(1)'));assert.ok(!imageUrlAllowed('//example.com/image'));assert.ok(imageUrlAllowed('/ads/image.webp'));assert.ok(!inCampaignWindow(null,'2026-01-01T00:00:00Z',Date.parse('2026-02-01')));for(let n=2;n<30;n++){const [a,b]=middleAdPositions(n);assert.ok(a>=1&&b>a&&b<=n);}});
