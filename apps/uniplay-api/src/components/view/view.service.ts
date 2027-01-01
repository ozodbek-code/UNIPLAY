import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import {
	isDuplicateError,
	lookupAuthMemberLiked,
	lookupMember,
	unwindMember,
	visibleFieldStatuses,
} from '../../libs/config';
import { SportFields } from '../../libs/dto/field/field';
import { OrdinaryInquiry } from '../../libs/dto/field/field.input';
import { View } from '../../libs/dto/view/view';
import { ViewInput } from '../../libs/dto/view/view.input';
import { ViewGroup } from '../../libs/enums/view.enum';

@Injectable()
export class ViewService {
	constructor(@InjectModel('View') private readonly viewModel: Model<View>) {}

	/** Returns true only for the first view: later visits just refresh updatedAt **/
	public async recordView(input: ViewInput): Promise<boolean> {
		const { memberId, viewRefId, viewGroup } = input;
		try {
			const result = await this.viewModel
				.updateOne({ memberId, viewRefId }, { $set: { viewGroup } }, { upsert: true })
				.exec();
			return result.upsertedCount > 0;
		} catch (err) {
			// two first visits at the same moment: the other one is counted
			if (isDuplicateError(err)) return false;
			throw err;
		}
	}

	public async getVisitedFields(memberId: ObjectId, input: OrdinaryInquiry): Promise<SportFields> {
		const { page, limit } = input;

		const result = await this.viewModel
			.aggregate([
				{ $match: { memberId, viewGroup: ViewGroup.FIELD } },
				{ $sort: { updatedAt: -1, _id: -1 } },
				{ $lookup: { from: 'fields', localField: 'viewRefId', foreignField: '_id', as: 'fieldData' } },
				{ $unwind: '$fieldData' },
				{ $replaceRoot: { newRoot: '$fieldData' } },
				{ $match: { fieldStatus: { $in: visibleFieldStatuses } } },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							lookupAuthMemberLiked(memberId),
							lookupMember,
							unwindMember,
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}
}
