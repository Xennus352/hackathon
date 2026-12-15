# Appwrite Schema

Project `6b1fa5950009d0da20b3` (Hackathon, Singapore); endpoint `https://sgp.cloud.appwrite.io/v1`; shared database `agrilink`.

All collection IDs below were created and verified through Appwrite MCP. Runtime code uses current TablesDB row APIs against these compatible structured collections. IDs are shared with Flutter.

## Compatibility

The current plan rejected a second VectorsDB database and four additional Storage buckets. Real 384-dimensional multilingual embedding arrays are stored in knowledge_chunks; Flutter retrieves locally. Logical file categories share the protected agricultural-documents bucket. No native VectorsDB deployment or plan upgrade is claimed.

## Conventions

Relationships use document IDs. Money is MMK, stock is integer, dates are ISO 8601 UTC. Appwrite supplies $id/$createdAt/$updatedAt/$sequence/$permissions. The built-in $sequence cannot be range-filtered in this environment: synchronization uses an explicit indexed syncVersion plus the transactionally incremented knowledge_sync_state/published row. Publication versions are bounded to 2,147,483,647 and transmitted as decimal strings. All client writes go through validated workflows.

## knowledge_sync_state

| Field | Type | Required |
| --- | --- | --- |
| `version` | integer | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_status` (key: status), `search` (fulltext: searchText).

## file_records

| Field | Type | Required |
| --- | --- | --- |
| `ownerId` | string (36 chars) | Yes |
| `kind` | string (80 chars) | Yes |
| `entityId` | string (36 chars) | No |
| `name` | string (255 chars) | Yes |
| `mime` | string (120 chars) | Yes |
| `size` | integer | Yes |
| `bucketId` | string (36 chars) | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_status` (key: status), `search` (fulltext: searchText).

## staff_profiles

| Field | Type | Required |
| --- | --- | --- |
| `userId` | string (36 chars) | Yes |
| `name` | string (160 chars) | Yes |
| `email` | string (254 chars) | Yes |
| `role` | string (40 chars) | Yes |
| `phone` | string (40 chars) | No |
| `townships` | string[] (120 chars) | No |
| `region` | string (120 chars) | No |
| `shopId` | string (36 chars) | No |
| `active` | boolean | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_userId` (unique: userId), `by_role` (key: role), `by_shopId` (key: shopId), `by_status` (key: status), `search` (fulltext: searchText).

## officer_assignments

| Field | Type | Required |
| --- | --- | --- |
| `officerId` | string (36 chars) | Yes |
| `township` | string (120 chars) | Yes |
| `region` | string (120 chars) | No |
| `responsibilities` | string (2000 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_officerId` (key: officerId), `by_township` (key: township), `by_status` (key: status), `search` (fulltext: searchText).

## audit_logs

| Field | Type | Required |
| --- | --- | --- |
| `actorId` | string (36 chars) | Yes |
| `action` | string (80 chars) | Yes |
| `resource` | string (80 chars) | Yes |
| `resourceId` | string (36 chars) | No |
| `details` | mediumtext | No |
| `occurredAt` | datetime | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_actorId` (key: actorId), `by_resourceId` (key: resourceId), `by_status` (key: status), `search` (fulltext: searchText).

## notifications

| Field | Type | Required |
| --- | --- | --- |
| `userId` | string (36 chars) | Yes |
| `title` | string (255 chars) | Yes |
| `message` | string (2000 chars) | No |
| `href` | string (255 chars) | No |
| `read` | boolean | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_userId` (key: userId), `by_status` (key: status), `search` (fulltext: searchText).

## shops

| Field | Type | Required |
| --- | --- | --- |
| `ownerId` | string (36 chars) | Yes |
| `name` | string (160 chars) | Yes |
| `ownerName` | string (160 chars) | Yes |
| `phone` | string (40 chars) | Yes |
| `address` | string (1000 chars) | Yes |
| `city` | string (120 chars) | No |
| `township` | string (120 chars) | Yes |
| `village` | string (120 chars) | No |
| `latitude` | double | No |
| `longitude` | double | No |
| `openingHours` | string (1000 chars) | No |
| `description` | mediumtext | No |
| `logoId` | string (36 chars) | No |
| `verificationFileIds` | string[] (36 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_ownerId` (key: ownerId), `by_township` (key: township), `by_status` (key: status), `search` (fulltext: searchText).

## products

| Field | Type | Required |
| --- | --- | --- |
| `shopId` | string (36 chars) | Yes |
| `name` | string (255 chars) | Yes |
| `description` | mediumtext | No |
| `categoryId` | string (36 chars) | No |
| `category` | string (120 chars) | No |
| `price` | double | Yes |
| `stock` | integer | Yes |
| `lowStockThreshold` | integer | No |
| `unit` | string (80 chars) | Yes |
| `expiryDate` | datetime | No |
| `registrationNumber` | string (120 chars) | No |
| `imageIds` | string[] (36 chars) | No |
| `available` | boolean | Yes |
| `approvalStatus` | string (40 chars) | No |
| `batchNumber` | string (120 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_shopId` (key: shopId), `by_categoryId` (key: categoryId), `by_status` (key: status), `search` (fulltext: searchText).

## categories

| Field | Type | Required |
| --- | --- | --- |
| `shopId` | string (36 chars) | Yes |
| `name` | string (120 chars) | Yes |
| `description` | string (1000 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_shopId` (key: shopId), `by_status` (key: status), `search` (fulltext: searchText).

## inventory_transactions

| Field | Type | Required |
| --- | --- | --- |
| `shopId` | string (36 chars) | Yes |
| `productId` | string (36 chars) | Yes |
| `quantity` | integer | Yes |
| `reason` | string (1000 chars) | Yes |
| `batchNumber` | string (120 chars) | No |
| `expiryDate` | datetime | No |
| `actorId` | string (36 chars) | Yes |
| `orderId` | string (36 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_shopId` (key: shopId), `by_productId` (key: productId), `by_orderId` (key: orderId), `by_status` (key: status), `search` (fulltext: searchText).

## orders

| Field | Type | Required |
| --- | --- | --- |
| `shopId` | string (36 chars) | Yes |
| `reference` | string (36 chars) | Yes |
| `trackingHash` | string (128 chars) | Yes |
| `customerName` | string (160 chars) | Yes |
| `phone` | string (40 chars) | Yes |
| `township` | string (120 chars) | Yes |
| `address` | string (1000 chars) | No |
| `total` | double | Yes |
| `rejectionReason` | string (1000 chars) | No |
| `deliveryMethod` | string (40 chars) | No |
| `notes` | string (2000 chars) | No |
| `idempotencyKey` | string (64 chars) | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_shopId` (key: shopId), `by_reference` (unique: reference), `by_idempotencyKey` (unique: idempotencyKey), `by_status` (key: status), `search` (fulltext: searchText).

## order_items

| Field | Type | Required |
| --- | --- | --- |
| `shopId` | string (36 chars) | Yes |
| `orderId` | string (36 chars) | Yes |
| `productId` | string (36 chars) | Yes |
| `productName` | string (255 chars) | Yes |
| `quantity` | integer | Yes |
| `unitPrice` | double | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_shopId` (key: shopId), `by_orderId` (key: orderId), `by_status` (key: status), `search` (fulltext: searchText).

## crop_reports

| Field | Type | Required |
| --- | --- | --- |
| `reportId` | string (36 chars) | Yes |
| `township` | string (120 chars) | Yes |
| `city` | string (120 chars) | Yes |
| `village` | string (120 chars) | No |
| `latitude` | double | No |
| `longitude` | double | No |
| `cropType` | string (120 chars) | Yes |
| `imageIds` | string[] (36 chars) | No |
| `aiDiseasePrediction` | string (255 chars) | No |
| `aiConfidence` | double | No |
| `aiModelVersion` | string (120 chars) | No |
| `assignedOfficerId` | string (36 chars) | No |
| `officerComments` | mediumtext | No |
| `submittedAt` | datetime | Yes |
| `trackingHash` | string (128 chars) | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_township` (key: township), `by_assignedOfficerId` (key: assignedOfficerId), `by_reportId` (unique: reportId), `by_status` (key: status), `search` (fulltext: searchText).

## report_comments

| Field | Type | Required |
| --- | --- | --- |
| `reportId` | string (36 chars) | Yes |
| `authorId` | string (36 chars) | Yes |
| `comment` | mediumtext | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_reportId` (key: reportId), `by_status` (key: status), `search` (fulltext: searchText).

## report_assignments

| Field | Type | Required |
| --- | --- | --- |
| `reportId` | string (36 chars) | Yes |
| `officerId` | string (36 chars) | Yes |
| `assignedBy` | string (36 chars) | Yes |
| `assignedAt` | datetime | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_reportId` (key: reportId), `by_officerId` (key: officerId), `by_status` (key: status), `search` (fulltext: searchText).

## knowledge_documents

| Field | Type | Required |
| --- | --- | --- |
| `title` | string (255 chars) | Yes |
| `description` | mediumtext | No |
| `category` | string (120 chars) | Yes |
| `cropType` | string (120 chars) | No |
| `language` | string (10 chars) | Yes |
| `source` | string (1000 chars) | Yes |
| `publicationDate` | datetime | No |
| `author` | string (160 chars) | Yes |
| `version` | integer | Yes |
| `fileId` | string (36 chars) | No |
| `content` | mediumtext | No |
| `processingLog` | mediumtext | No |
| `embeddingModel` | string (255 chars) | No |
| `embeddingDimensions` | integer | No |
| `chunkCount` | integer | No |
| `reviewedBy` | string (36 chars) | No |
| `rejectionReason` | string (2000 chars) | No |
| `contentHash` | string (128 chars) | No |
| `processingRunId` | string (36 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_language` (key: language), `by_category` (key: category), `by_status` (key: status), `search` (fulltext: searchText).

## knowledge_chunks

| Field | Type | Required |
| --- | --- | --- |
| `documentId` | string (36 chars) | Yes |
| `documentVersion` | integer | Yes |
| `runId` | string (36 chars) | Yes |
| `position` | integer | Yes |
| `text` | mediumtext | Yes |
| `embedding` | double[] | Yes |
| `embeddingModel` | string (255 chars) | Yes |
| `embeddingDimensions` | integer | Yes |
| `language` | string (10 chars) | Yes |
| `cropType` | string (120 chars) | No |
| `category` | string (120 chars) | No |
| `source` | string (1000 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_documentId` (key: documentId), `by_runId` (key: runId), `by_status` (key: status), `search` (fulltext: searchText).

## disease_knowledge

| Field | Type | Required |
| --- | --- | --- |
| `name` | string (255 chars) | Yes |
| `burmeseName` | string (255 chars) | Yes |
| `scientificName` | string (255 chars) | No |
| `affectedCrops` | string[] (120 chars) | Yes |
| `symptoms` | mediumtext | Yes |
| `causes` | mediumtext | No |
| `prevention` | mediumtext | Yes |
| `treatment` | mediumtext | Yes |
| `productRecommendations` | mediumtext | No |
| `applicationInstructions` | mediumtext | No |
| `safetyPrecautions` | mediumtext | Yes |
| `references` | mediumtext | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_status` (key: status), `search` (fulltext: searchText).

## knowledge_versions

| Field | Type | Required |
| --- | --- | --- |
| `syncVersion` | integer | No |
| `documentId` | string (36 chars) | Yes |
| `documentVersion` | integer | Yes |
| `runId` | string (36 chars) | No |
| `action` | string (40 chars) | Yes |
| `actorId` | string (36 chars) | Yes |
| `snapshot` | mediumtext | No |
| `publishedAt` | datetime | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_documentId` (key: documentId), `by_syncVersion` (key: syncVersion), `by_status` (key: status), `search` (fulltext: searchText).

## announcements

| Field | Type | Required |
| --- | --- | --- |
| `title` | string (255 chars) | Yes |
| `body` | mediumtext | Yes |
| `townships` | string[] (120 chars) | No |
| `category` | string (120 chars) | No |
| `publishAt` | datetime | No |
| `expiresAt` | datetime | No |
| `authorId` | string (36 chars) | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_status` (key: status), `search` (fulltext: searchText).

## agricultural_locations

| Field | Type | Required |
| --- | --- | --- |
| `name` | string (255 chars) | Yes |
| `region` | string (120 chars) | Yes |
| `city` | string (120 chars) | Yes |
| `township` | string (120 chars) | Yes |
| `village` | string (120 chars) | No |
| `latitude` | double | No |
| `longitude` | double | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_township` (key: township), `by_status` (key: status), `search` (fulltext: searchText).

## service_requests

| Field | Type | Required |
| --- | --- | --- |
| `township` | string (120 chars) | Yes |
| `subject` | string (255 chars) | Yes |
| `description` | mediumtext | Yes |
| `assignedOfficerId` | string (36 chars) | No |
| `contact` | string (160 chars) | No |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_township` (key: township), `by_status` (key: status), `search` (fulltext: searchText).

## rate_limits

| Field | Type | Required |
| --- | --- | --- |
| `count` | integer | Yes |
| `expiresAt` | datetime | Yes |
| `searchText` | string (2048 chars) | No |
| `status` | string (40 chars) | No |

Indexes: `by_status` (key: status), `search` (fulltext: searchText).

## Integrity

The Function validates ownership, categories, file references, officer responsibilities and status transitions. Orders snapshot product names/prices and reserve stock atomically. Staff IDs match Auth IDs. File-record IDs match physical Storage IDs. Published chunk runs remain immutable. The publication counter cannot be edited through generic CRUD.

Machine-readable source: backend/schema.json. scripts/create-schema.mjs regenerates local schema documentation inputs; it never mutates Appwrite.
