import test from 'node:test';
import assert from 'node:assert/strict';
import {parseYoutubeReplayViewSnapshot as parse} from '../lib/video/youtube-view-snapshot.ts';

const now=Date.parse('2026-12-30T07:10:00Z');
const row={video_id:'0jAZGe3-Dsc',view_count:'468',fetched_at:'2026-12-30T07:09:00Z'};
test('uses the exact provider number, no local metric',()=>{
 assert.deepEqual(parse(row,'0jAZGe3-Dsc',now),{videoId:'0jAZGe3-Dsc',views:468,updatedAt:'2026-12-30T07:09:00.000Z',stale:false});
});
test('zero genuine views stays zero',()=>assert.equal(parse({...row,view_count:0},undefined,now)?.views,0));
test('missing, corrupt, wrong source or unsafe counts return no value',()=>{
 for (const value of [null,undefined,{}, {...row,view_count:null},{...row,view_count:-1},{...row,view_count:1.5},{...row,view_count:'9007199254740992'},{...row,view_count:'1e3'},{...row,video_id:'invalid'}]) assert.equal(parse(value,undefined,now),null);
 assert.equal(parse(row,'T4SZGQpgUyg',now),null);
});
test('stale official data is distinguished and very old data withheld',()=>{
 assert.equal(parse({...row,fetched_at:'2026-12-30T06:50:00Z'},undefined,now)?.stale,true);
 assert.equal(parse({...row,fetched_at:'2026-12-29T07:00:00Z'},undefined,now),null);
 assert.equal(parse({...row,fetched_at:'2099-01-01T00:00:00Z'},undefined,now),null);
});
