import assert from 'node:assert/strict';
import {test} from 'node:test';
import {replayPath,isReplayShortCode} from '../lib/video/replay-urls.ts';
test('short replay URL is stable and accepts a database code',()=>{assert.equal(replayPath({id:'old-uuid',shortCode:'000000ab'}),'/r/000000ab');assert.equal(replayPath({id:'old-uuid',short_code:'000000ab'}),'/r/000000ab');});
test('malformed codes are not accepted',()=>{for(const code of ['abc','../admin','0000000G','000000000','0000000A'])assert.equal(isReplayShortCode(code),false);assert.equal(replayPath({id:'legacy-123',shortCode:'../admin'}),'/replays/legacy-123');});
