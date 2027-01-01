import type { ObjectId } from 'mongoose';
import { LikeGroup } from '../../enums/like.enum';

/** Internal: built by services, never sent by the client **/
export interface LikeInput {
	memberId: ObjectId;
	likeRefId: ObjectId;
	likeGroup: LikeGroup;
}
