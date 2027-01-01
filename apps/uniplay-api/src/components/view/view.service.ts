import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { isDuplicateError } from '../../libs/config';
import { View } from '../../libs/dto/view/view';
import { ViewInput } from '../../libs/dto/view/view.input';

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
}
