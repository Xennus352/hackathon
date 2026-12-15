const s=(key,size,required=false)=>({key,type:'string',size,required});
const n=(key,required=false)=>({key,type:'double',required});
const i=(key,required=false)=>({key,type:'integer',required});
const b=(key,value)=>({key,type:'boolean',required:false,default:value});
const definitions={
 farmer_profiles:[s('owner_user_id',128,true),s('recovery_code',12,true),s('region_id',64),s('town_id',64),s('location_source',32),n('latitude'),n('longitude'),s('updated_at',64),s('owner_token_hash',64,true)],
 observations:[s('owner_user_id',128,true),s('local_id',128,true),s('crop_name',128,true),s('disease_code',128),s('disease_label',255),n('confidence'),s('notes',2000),s('region_id',64),s('town_id',64),s('created_at',64,true)],
 agro_shops:[s('shop_id',128,true),s('name_en',255,true),s('name_my',255,true),s('region_id',64,true),s('town_id',64,true),s('address_en',255),s('address_my',255),s('phone',64),n('latitude',true),n('longitude',true),b('is_verified',true)],
 shop_medications:[s('item_id',128,true),s('shop_id',128,true),s('disease_code',128,true),s('med_name_en',255,true),s('med_name_my',255,true),s('active_ingredient',255),s('dosage_en',512),s('dosage_my',512),i('price_mmk',true),b('in_stock',true)],
 shop_orders:[s('order_id',128,true),s('owner_user_id',128,true),s('recovery_code',12),s('shop_id',128,true),s('item_id',128,true),i('quantity',true),i('total_mmk',true),s('farmer_phone',64),s('region_id',64),s('town_id',64),s('status',32,true),s('created_at',64,true),s('portal_order_id',36)],
};
const indexed={farmer_profiles:['owner_user_id','recovery_code','region_id','town_id'],observations:['owner_user_id','local_id','disease_code','region_id','town_id'],agro_shops:['shop_id','region_id','town_id'],shop_medications:['item_id','shop_id','disease_code'],shop_orders:['order_id','owner_user_id','recovery_code','shop_id','region_id','town_id']};
const uniques=new Set(['recovery_code:farmer_profiles','shop_id:agro_shops','item_id:shop_medications','order_id:shop_orders']);
export const farmerCollections=Object.entries(definitions).map(([id,attributes])=>({id,name:id,attributes,indexes:[...indexed[id].map(key=>({key:'by_'+key,type:uniques.has(key+':'+id)?'unique':'key',attributes:[key]})),...(id==='observations'?[{key:'owner_local',type:'unique',attributes:['owner_user_id','local_id']}]:[]),...(id==='agro_shops'?[{key:'verified_location',type:'key',attributes:['is_verified','region_id','town_id']}]:[]),...(id==='shop_medications'?[{key:'shop_disease',type:'key',attributes:['shop_id','disease_code']}]:[])],permissions:['read("label:superadmin")','read("label:departmentadmin")'],documentSecurity:true}));
