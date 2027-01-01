import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { Booking, Bookings, CitySchedule, FieldSchedule } from '../../libs/dto/booking/booking';
import {
	AllBookingsInquiry,
	BookingInput,
	BookingsInquiry,
	CityScheduleInquiry,
	ScheduleInquiry,
} from '../../libs/dto/booking/booking.input';
import { Member } from '../../libs/dto/member/member';
import { MemberType } from '../../libs/enums/member.enum';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { BookingService } from './booking.service';

@Resolver()
export class BookingResolver {
	constructor(private readonly bookingService: BookingService) {}

	@Query(() => FieldSchedule)
	public async getFieldSchedule(@Args('input') input: ScheduleInquiry): Promise<FieldSchedule> {
		return await this.bookingService.getFieldSchedule(input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => CitySchedule)
	public async getCitySchedule(
		@Args('input') input: CityScheduleInquiry,
		@AuthMember('_id') memberId: ObjectId | null,
	): Promise<CitySchedule> {
		return await this.bookingService.getCitySchedule(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Booking)
	public async createBooking(
		@Args('input') input: BookingInput,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Booking> {
		return await this.bookingService.createBooking(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Booking)
	public async cancelBooking(@Args('bookingId') input: string, @AuthMember() authMember: Member): Promise<Booking> {
		return await this.bookingService.cancelBooking(authMember, shapeIntoMongoObjectId(input));
	}

	@UseGuards(AuthGuard)
	@Query(() => Bookings)
	public async getMyBookings(
		@Args('input') input: BookingsInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Bookings> {
		return await this.bookingService.getMyBookings(memberId, input);
	}

	/** OWNER **/

	@Roles(MemberType.OWNER)
	@UseGuards(RolesGuard)
	@Query(() => Bookings)
	public async getOwnerBookings(
		@Args('input') input: AllBookingsInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Bookings> {
		return await this.bookingService.getOwnerBookings(memberId, input);
	}

	/** ADMIN **/

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => Bookings)
	public async getAllBookingsByAdmin(@Args('input') input: AllBookingsInquiry): Promise<Bookings> {
		return await this.bookingService.getAllBookingsByAdmin(input);
	}
}
