import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { Member } from '../../libs/dto/member/member';
import { Message } from '../../libs/enums/common.enum';
import { MemberStatus } from '../../libs/enums/member.enum';
import { T } from '../../libs/types/common';

@Injectable()
export class AuthService {
	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		private readonly jwtService: JwtService,
	) {}

	public async hashPassword(memberPassword: string): Promise<string> {
		const salt = await bcrypt.genSalt();
		return await bcrypt.hash(memberPassword, salt);
	}

	public async comparePasswords(password: string, hashedPassword: string): Promise<boolean> {
		return await bcrypt.compare(password, hashedPassword);
	}

	/** Anyone can read a token's payload: only public data goes into it **/
	public async createToken(member: Member): Promise<string> {
		const payload: T = {
			_id: String(member._id),
			memberType: member.memberType,
			memberNick: member.memberNick,
			memberFullName: member.memberFullName,
			memberImage: member.memberImage,
		};
		return await this.jwtService.signAsync(payload);
	}

	/** The member is read from the database, so blocking or a new role works immediately **/
	public async verifyToken(token: string): Promise<Member> {
		let payload: T;
		try {
			payload = await this.jwtService.verifyAsync(token);
		} catch (err) {
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}

		const member = await this.memberModel
			.findOne({ _id: payload._id, memberStatus: MemberStatus.ACTIVE })
			.lean<Member>()
			.exec();
		if (!member) throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		return member;
	}

	/** Authorization: Bearer <token> **/
	public async authenticate(request: T): Promise<Member> {
		const token = request.headers.authorization?.split(' ')[1];
		if (!token) throw new UnauthorizedException(Message.TOKEN_NOT_EXIST);
		return await this.verifyToken(token);
	}
}
