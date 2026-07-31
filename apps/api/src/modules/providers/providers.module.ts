import { Module } from "@nestjs/common";
import { SecretsService } from "../../infrastructure/security/secrets.service";
import { ProvidersController } from "./providers.controller";
import { ProvidersService } from "./providers.service";

@Module({
  controllers: [ProvidersController],
  providers: [ProvidersService, SecretsService],
  exports: [ProvidersService],
})
export class ProvidersModule {}
