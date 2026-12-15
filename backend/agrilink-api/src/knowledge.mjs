import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chunkText, assert, fail } from './policy.mjs';
export const MODEL='intfloat/multilingual-e5-small';
export const ONNX_MODEL='Xenova/multilingual-e5-small';
export const DIMENSIONS=384;
export const ASSET_HASHES={
  'onnx/model_quantized.onnx':'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193',
  'tokenizer.json':'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',
  'tokenizer_config.json':'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b'
};
let pipelinePromise;
async function embeddingRuntime(){
  // Appwrite's Alpine runtime uses musl. ONNX Runtime Web uses portable WASM,
  // avoiding the glibc-only native binding in onnxruntime-node.
  const [{Tokenizer},{InferenceSession,Tensor,env}]=await Promise.all([import('@huggingface/tokenizers'),import('onnxruntime-web')]);
  env.wasm.numThreads=1;
  await mkdir('/tmp/agrilink-models',{recursive:true});
  async function asset(name){
    const path=`/tmp/agrilink-models/${name.replaceAll('/','-')}`;
    try{const cached=await readFile(path);assert(createHash('sha256').update(cached).digest('hex')===ASSET_HASHES[name],'Cached embedding asset checksum mismatch',502);return cached;}catch(error){if(error.status)throw error;}
    const response=await fetch(`https://huggingface.co/${ONNX_MODEL}/resolve/main/${name}`);
    assert(response.ok,`Embedding asset download failed: ${name}`,502);
    const bytes=Buffer.from(await response.arrayBuffer());assert(createHash('sha256').update(bytes).digest('hex')===ASSET_HASHES[name],'Downloaded embedding asset checksum mismatch',502);await writeFile(path,bytes);return bytes;
  }
  const [vocabulary,config,model]=await Promise.all([asset('tokenizer.json'),asset('tokenizer_config.json'),asset('onnx/model_quantized.onnx')]);
  const tokenizer=new Tokenizer(JSON.parse(vocabulary),JSON.parse(config));
  const session=await InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all',enableMemPattern:false});
  return {tokenizer,session,Tensor};
}
export async function embed(texts,prefix='passage: '){
  pipelinePromise??=embeddingRuntime().catch(error=>{pipelinePromise=undefined;throw error;});
  const {tokenizer,session,Tensor}=await pipelinePromise;
  const vectors=[];
  for(const text of texts){
    const encoded=tokenizer.encode(`${prefix}${text}`,{add_special_tokens:true,return_token_type_ids:true});
    assert(encoded.ids.length<=512,'Chunk exceeds the model token limit. Shorten this passage.',422);
    const shape=[1,encoded.ids.length];const inputs={input_ids:new Tensor('int64',BigInt64Array.from(encoded.ids,BigInt),shape),attention_mask:new Tensor('int64',BigInt64Array.from(encoded.attention_mask,BigInt),shape)};
    if(session.inputNames.includes('token_type_ids'))inputs.token_type_ids=new Tensor('int64',BigInt64Array.from(encoded.token_type_ids,BigInt),shape);
    const output=await session.run(inputs);const states=output.last_hidden_state||Object.values(output)[0];
    const vector=Array(DIMENSIONS).fill(0);let tokens=0;
    for(let index=0;index<encoded.ids.length;index++){if(!encoded.attention_mask[index])continue;tokens++;for(let d=0;d<DIMENSIONS;d++)vector[d]+=states.data[index*DIMENSIONS+d];}
    for(let d=0;d<DIMENSIONS;d++)vector[d]/=tokens;
    const norm=Math.hypot(...vector);for(let d=0;d<DIMENSIONS;d++)vector[d]/=norm;
    assert(vector.length===DIMENSIONS&&vector.every(Number.isFinite),'Embedding model output is invalid',502);vectors.push(vector);
  }
  return vectors;
}
export async function extract(bytes,filename){
  const ext=filename.split('.').pop()?.toLowerCase();
  if(ext==='pdf'){const {PDFParse}=await import('pdf-parse');const parser=new PDFParse({data:new Uint8Array(bytes)});try{return (await parser.getText()).text;}finally{await parser.destroy();}}
  if(ext==='docx'){const mammoth=await import('mammoth');return (await mammoth.extractRawText({buffer:bytes})).value;}
  if(ext==='csv'){const {parse}=await import('csv-parse/sync');return parse(bytes.toString('utf8'),{bom:true,skip_empty_lines:true}).map(row=>row.join(' | ')).join('\n');}
  if(ext==='json')return JSON.stringify(JSON.parse(bytes.toString('utf8')),null,2);
  if(ext==='txt')return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  fail('Supported knowledge formats: PDF, DOCX, TXT, CSV, JSON.');
}
export async function processKnowledge({document,readFile,saveChunk,update,runId}){
  assert(['draft','failed','rejected','review'].includes(document.status),'Archive published knowledge before creating a new revision.');
  await update({status:'processing',processingRunId:runId,processingLog:'Extracting document text…'});
  try{
    const content=document.fileId?await readFile(document.fileId):document.content;
    assert(typeof content==='string'&&content.trim().length>20,'No usable text was extracted. Scanned PDFs require OCR before upload.',422);
    assert(content.length<=100000,'Extracted text exceeds 100,000 characters; split the source document.',422);
    const chunks=chunkText(content);
    assert(chunks.length<=180,'Document contains too many chunks; split it into smaller documents.',422);
    await update({content,processingLog:`Extracted ${content.length} characters; generating ${chunks.length} multilingual embeddings.`});
    for(let index=0;index<chunks.length;index++){
      const [embedding]=await embed([chunks[index]]);
      await saveChunk({documentId:document.$id,documentVersion:document.version,runId,position:index,text:chunks[index],embedding,embeddingModel:MODEL,embeddingDimensions:DIMENSIONS,language:document.language,cropType:document.cropType??'',category:document.category,source:document.source,status:'review'});
      await update({processingLog:`Embedded ${index+1}/${chunks.length} chunks.`});
    }
    return await update({status:'review',chunkCount:chunks.length,embeddingModel:MODEL,embeddingDimensions:DIMENSIONS,contentHash:createHash('sha256').update(content).digest('hex'),processingLog:`Extraction, cleaning, chunking and ${chunks.length} embeddings completed. Awaiting department approval.`});
  }catch(error){await update({status:'failed',processingLog:String(error.message).slice(0,9000)});throw error;}
}
