import type { ObjectId } from 'mongoose';
import { ViewGroup } from '../../enums/view.enum';

/** Internal: built by services, never sent by the client **/
export interface ViewInput {
	memberId: ObjectId;
	viewRefId: ObjectId;
	viewGroup: ViewGroup;
}
