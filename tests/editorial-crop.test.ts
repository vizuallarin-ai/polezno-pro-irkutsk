import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_POINT, editorialCropProps, mediaEditorialCrop, validateEditorialCrop, readEditorialCrop } from '../lib/editorial-crop'
const p=DEFAULT_POINT, crop={v:1 as const,desktop:p}
test('unset crop preserves the existing image and does not request custom CSS',()=>{
  assert.equal(validateEditorialCrop(null),true);assert.deepEqual(editorialCropProps(),{})
})
test('mobile inherits desktop until explicitly adjusted, inclusive edges are valid',()=>{
  assert.deepEqual(readEditorialCrop(crop), crop)
  const d=editorialCropProps(crop).style as Record<string,unknown>
  assert.equal(d['--crop-pos-m'],d['--crop-pos-d'])
  const m=readEditorialCrop({...crop,mobile:{x:0,y:100,zoom:2.5}})
  assert.equal((editorialCropProps(m).style as Record<string,unknown>)['--crop-zoom-m'],2.5)
})
test('only well-formed finite numeric crop values can reach CSS',()=>{
  for (const n of [NaN,Infinity,-1,101,'50',null]) assert.equal(readEditorialCrop({...crop,desktop:{...p,x:n}}),undefined)
  for(const z of [0,.9,2.51,'2']) assert.equal(readEditorialCrop({...crop,desktop:{...p,zoom:z}}),undefined)
  for(const bad of [{...crop,mobile:null},{...crop,v:2},{...crop,arbitrary:true},[],{...crop,mobile:{x:3}}]) assert.notEqual(validateEditorialCrop(bad),true)
})
test('private and unpopulated media do not expose an edit',()=>{
  assert.equal(mediaEditorialCrop(17),undefined)
  assert.equal(mediaEditorialCrop({visibility:'private', editorialCrop:crop}),undefined)
  assert.deepEqual(mediaEditorialCrop({visibility:'public',editorialCrop:crop}),crop)
})