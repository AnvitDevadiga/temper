# Temper morning report

- Run id: run-20261220-112838.
- Started: 2026-12-20T11:28:38.978Z.
- Ended: 2026-12-20T19:29:08.440Z.
- Duration: 8 h 0 min.
- Generated: 2026-12-20T22:46:36.731Z.

## Result

- Mutation score before: 78.8% (1959 of 2486 caught).
- Mutation score after: 95.21% (2367 of 2486 caught), measured by a fresh Stryker run.
- Proven: 365.
- Gave up: 118.
- Errored: 0.
- Not reached: 44.
- Stop reason: the time limit was reached.
- Pull requests: 300 opened, 299 merged after the checks passed, 1 blocked, 0 errored.

## Checked by an independent re-run

- Confirmed by the re-run: 344 of 365 proven mutants.
- 1557 at src/decorator/string/IsTimeZone.ts:36 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1771 at src/decorator/string/is-iso4217-currency-code.ts:24 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1805 at src/decorator/string/isISO6391.ts:24 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1085 at src/decorator/string/IsISIN.ts:26 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1328 at src/decorator/string/IsMobilePhone.ts:51 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1446 at src/decorator/string/IsPort.ts:22 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1447 at src/decorator/string/IsPort.ts:23 still survives the re-run: the Referee proved it, the re-run disagrees.
- 338 at src/decorator/common/IsOptional.ts:7 still survives the re-run: the Referee proved it, the re-run disagrees.
- 413 at src/decorator/common/ValidateNested.ts:12 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1073 at src/decorator/string/IsISIN.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1087 at src/decorator/string/IsISO31661Alpha2.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1101 at src/decorator/string/IsISO31661Alpha3.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1313 at src/decorator/string/IsMobilePhone.ts:6 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1404 at src/decorator/string/IsPhoneNumber.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1435 at src/decorator/string/IsPort.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1539 at src/decorator/string/IsTimeZone.ts:4 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1558 at src/decorator/string/IsTimeZone.ts:36 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1759 at src/decorator/string/is-iso4217-currency-code.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1772 at src/decorator/string/is-iso4217-currency-code.ts:24 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1793 at src/decorator/string/isISO6391.ts:5 still survives the re-run: the Referee proved it, the re-run disagrees.
- 1806 at src/decorator/string/isISO6391.ts:24 still survives the re-run: the Referee proved it, the re-run disagrees.

## Proven tests

The Referee verified each of these: the test passes on the real code, fails on the bugged code, and passes again.

| Mutant | File:line | Mutator | Attempts | Test file |
| --- | --- | --- | --- | --- |
| 18 | src/container.ts:51 | ConditionalExpression | 1 | test/mutants/container-ts-m18.test.ts |
| 19 | src/container.ts:51 | ConditionalExpression | 1 | test/mutants/container-ts-m19.test.ts |
| 36 | src/decorator/ValidationOptions.ts:41 | BooleanLiteral | 1 | test/mutants/ValidationOptions-ts-m36.test.ts |
| 37 | src/decorator/ValidationOptions.ts:44 | ConditionalExpression | 1 | test/mutants/ValidationOptions-ts-m37.test.ts |
| 40 | src/decorator/ValidationOptions.ts:44 | ConditionalExpression | 1 | test/mutants/ValidationOptions-ts-m40.test.ts |
| 41 | src/decorator/ValidationOptions.ts:44 | LogicalOperator | 1 | test/mutants/ValidationOptions-ts-m41.test.ts |
| 42 | src/decorator/ValidationOptions.ts:44 | ConditionalExpression | 1 | test/mutants/ValidationOptions-ts-m42.test.ts |
| 43 | src/decorator/ValidationOptions.ts:44 | LogicalOperator | 1 | test/mutants/ValidationOptions-ts-m43.test.ts |
| 44 | src/decorator/ValidationOptions.ts:44 | ConditionalExpression | 1 | test/mutants/ValidationOptions-ts-m44.test.ts |
| 45 | src/decorator/ValidationOptions.ts:44 | LogicalOperator | 1 | test/mutants/ValidationOptions-ts-m45.test.ts |
| 46 | src/decorator/ValidationOptions.ts:44 | ConditionalExpression | 2 | test/mutants/ValidationOptions-ts-m46.test.ts |
| 47 | src/decorator/ValidationOptions.ts:44 | LogicalOperator | 1 | test/mutants/ValidationOptions-ts-m47.test.ts |
| 60 | src/decorator/array/ArrayContains.ts:13 | MethodExpression | 1 | test/mutants/ArrayContains-ts-m60.test.ts |
| 71 | src/decorator/array/ArrayContains.ts:26 | OptionalChaining | 1 | test/mutants/ArrayContains-ts-m71.test.ts |
| 87 | src/decorator/array/ArrayMaxSize.ts:24 | OptionalChaining | 1 | test/mutants/ArrayMaxSize-ts-m87.test.ts |
| 103 | src/decorator/array/ArrayMinSize.ts:24 | OptionalChaining | 1 | test/mutants/ArrayMinSize-ts-m103.test.ts |
| 112 | src/decorator/array/ArrayNotContains.ts:13 | MethodExpression | 1 | test/mutants/ArrayNotContains-ts-m112.test.ts |
| 123 | src/decorator/array/ArrayNotContains.ts:26 | OptionalChaining | 1 | test/mutants/ArrayNotContains-ts-m123.test.ts |
| 189 | src/decorator/common/Equals.ts:22 | OptionalChaining | 1 | test/mutants/Equals-ts-m189.test.ts |
| 241 | src/decorator/common/IsIn.ts:22 | OptionalChaining | 1 | test/mutants/IsIn-ts-m241.test.ts |
| 246 | src/decorator/common/IsLatLong.ts:11 | ConditionalExpression | 1 | test/mutants/IsLatLong-ts-m246.test.ts |
| 248 | src/decorator/common/IsLatLong.ts:11 | LogicalOperator | 1 | test/mutants/IsLatLong-ts-m248.test.ts |
| 249 | src/decorator/common/IsLatLong.ts:11 | ConditionalExpression | 1 | test/mutants/IsLatLong-ts-m249.test.ts |
| 260 | src/decorator/common/IsLatitude.ts:11 | ConditionalExpression | 1 | test/mutants/IsLatitude-ts-m260.test.ts |
| 262 | src/decorator/common/IsLatitude.ts:11 | LogicalOperator | 1 | test/mutants/IsLatitude-ts-m262.test.ts |
| 263 | src/decorator/common/IsLatitude.ts:11 | ConditionalExpression | 1 | test/mutants/IsLatitude-ts-m263.test.ts |
| 280 | src/decorator/common/IsLongitude.ts:11 | ConditionalExpression | 1 | test/mutants/IsLongitude-ts-m280.test.ts |
| 282 | src/decorator/common/IsLongitude.ts:11 | LogicalOperator | 1 | test/mutants/IsLongitude-ts-m282.test.ts |
| 283 | src/decorator/common/IsLongitude.ts:11 | ConditionalExpression | 1 | test/mutants/IsLongitude-ts-m283.test.ts |
| 335 | src/decorator/common/IsNotIn.ts:22 | OptionalChaining | 1 | test/mutants/IsNotIn-ts-m335.test.ts |
| 344 | src/decorator/common/IsOptional.ts:21 | ConditionalExpression | 1 | test/mutants/IsOptional-ts-m344.test.ts |
| 346 | src/decorator/common/IsOptional.ts:21 | LogicalOperator | 1 | test/mutants/IsOptional-ts-m346.test.ts |
| 347 | src/decorator/common/IsOptional.ts:21 | ConditionalExpression | 1 | test/mutants/IsOptional-ts-m347.test.ts |
| 349 | src/decorator/common/IsOptional.ts:21 | ConditionalExpression | 2 | test/mutants/IsOptional-ts-m349.test.ts |
| 362 | src/decorator/common/NotEquals.ts:22 | OptionalChaining | 1 | test/mutants/NotEquals-ts-m362.test.ts |
| 367 | src/decorator/common/Validate.ts:13 | ConditionalExpression | 1 | test/mutants/Validate-ts-m367.test.ts |
| 368 | src/decorator/common/Validate.ts:13 | ConditionalExpression | 1 | test/mutants/Validate-ts-m368.test.ts |
| 370 | src/decorator/common/Validate.ts:14 | ConditionalExpression | 1 | test/mutants/Validate-ts-m370.test.ts |
| 372 | src/decorator/common/Validate.ts:14 | LogicalOperator | 1 | test/mutants/Validate-ts-m372.test.ts |
| 376 | src/decorator/common/Validate.ts:15 | ConditionalExpression | 1 | test/mutants/Validate-ts-m376.test.ts |
| 432 | src/decorator/date/MaxDate.ts:10 | EqualityOperator | 1 | test/mutants/MaxDate-ts-m432.test.ts |
| 439 | src/decorator/date/MaxDate.ts:22 | OptionalChaining | 1 | test/mutants/MaxDate-ts-m439.test.ts |
| 449 | src/decorator/date/MinDate.ts:10 | EqualityOperator | 1 | test/mutants/MinDate-ts-m449.test.ts |
| 456 | src/decorator/date/MinDate.ts:22 | OptionalChaining | 1 | test/mutants/MinDate-ts-m456.test.ts |
| 464 | src/decorator/number/IsDivisibleBy.ts:11 | LogicalOperator | 1 | test/mutants/IsDivisibleBy-ts-m464.test.ts |
| 465 | src/decorator/number/IsDivisibleBy.ts:11 | ConditionalExpression | 1 | test/mutants/IsDivisibleBy-ts-m465.test.ts |
| 466 | src/decorator/number/IsDivisibleBy.ts:11 | LogicalOperator | 1 | test/mutants/IsDivisibleBy-ts-m466.test.ts |
| 467 | src/decorator/number/IsDivisibleBy.ts:11 | ConditionalExpression | 1 | test/mutants/IsDivisibleBy-ts-m467.test.ts |
| 478 | src/decorator/number/IsDivisibleBy.ts:23 | OptionalChaining | 1 | test/mutants/IsDivisibleBy-ts-m478.test.ts |
| 490 | src/decorator/number/IsNegative.ts:10 | EqualityOperator | 1 | test/mutants/IsNegative-ts-m490.test.ts |
| 507 | src/decorator/number/IsPositive.ts:10 | EqualityOperator | 1 | test/mutants/IsPositive-ts-m507.test.ts |
| 525 | src/decorator/number/Max.ts:10 | ConditionalExpression | 1 | test/mutants/Max-ts-m525.test.ts |
| 536 | src/decorator/number/Max.ts:22 | OptionalChaining | 1 | test/mutants/Max-ts-m536.test.ts |
| 560 | src/decorator/number/Min.ts:22 | OptionalChaining | 1 | test/mutants/Min-ts-m560.test.ts |
| 568 | src/decorator/object/IsInstance.ts:11 | ConditionalExpression | 1 | test/mutants/IsInstance-ts-m568.test.ts |
| 569 | src/decorator/object/IsInstance.ts:11 | LogicalOperator | 1 | test/mutants/IsInstance-ts-m569.test.ts |
| 570 | src/decorator/object/IsInstance.ts:11 | ConditionalExpression | 1 | test/mutants/IsInstance-ts-m570.test.ts |
| 578 | src/decorator/object/IsInstance.ts:27 | OptionalChaining | 1 | test/mutants/IsInstance-ts-m578.test.ts |
| 580 | src/decorator/object/IsInstance.ts:29 | ConditionalExpression | 1 | test/mutants/IsInstance-ts-m580.test.ts |
| 582 | src/decorator/object/IsInstance.ts:29 | OptionalChaining | 1 | test/mutants/IsInstance-ts-m582.test.ts |
| 611 | src/decorator/object/IsNotEmptyObject.ts:21 | ConditionalExpression | 1 | test/mutants/IsNotEmptyObject-ts-m611.test.ts |
| 621 | src/decorator/object/IsNotEmptyObject.ts:42 | OptionalChaining | 1 | test/mutants/IsNotEmptyObject-ts-m621.test.ts |
| 637 | src/decorator/string/Contains.ts:25 | OptionalChaining | 1 | test/mutants/Contains-ts-m637.test.ts |
| 653 | src/decorator/string/IsAlpha.ts:26 | OptionalChaining | 1 | test/mutants/IsAlpha-ts-m653.test.ts |
| 669 | src/decorator/string/IsAlphanumeric.ts:29 | OptionalChaining | 1 | test/mutants/IsAlphanumeric-ts-m669.test.ts |
| 741 | src/decorator/string/IsBase64.ts:29 | OptionalChaining | 1 | test/mutants/IsBase64-ts-m741.test.ts |
| 786 | src/decorator/string/IsByteLength.ts:25 | OptionalChaining | 1 | test/mutants/IsByteLength-ts-m786.test.ts |
| 787 | src/decorator/string/IsByteLength.ts:25 | OptionalChaining | 1 | test/mutants/IsByteLength-ts-m787.test.ts |
| 817 | src/decorator/string/IsCurrency.ts:29 | OptionalChaining | 1 | test/mutants/IsCurrency-ts-m817.test.ts |
| 856 | src/decorator/string/IsDecimal.ts:29 | OptionalChaining | 1 | test/mutants/IsDecimal-ts-m856.test.ts |
| 886 | src/decorator/string/IsEmail.ts:29 | OptionalChaining | 1 | test/mutants/IsEmail-ts-m886.test.ts |
| 916 | src/decorator/string/IsFQDN.ts:26 | OptionalChaining | 1 | test/mutants/IsFQDN-ts-m916.test.ts |
| 921 | src/decorator/string/IsFirebasePushId.ts:11 | Regex | 1 | test/mutants/IsFirebasePushId-ts-m921.test.ts |
| 922 | src/decorator/string/IsFirebasePushId.ts:11 | Regex | 1 | test/mutants/IsFirebasePushId-ts-m922.test.ts |
| 996 | src/decorator/string/IsHash.ts:28 | OptionalChaining | 1 | test/mutants/IsHash-ts-m996.test.ts |
| 1054 | src/decorator/string/IsIP.ts:29 | OptionalChaining | 1 | test/mutants/IsIP-ts-m1054.test.ts |
| 1070 | src/decorator/string/IsISBN.ts:29 | OptionalChaining | 1 | test/mutants/IsISBN-ts-m1070.test.ts |
| 1089 | src/decorator/string/IsISO31661Alpha2.ts:11 | ConditionalExpression | 1 | test/mutants/IsISO31661Alpha2-ts-m1089.test.ts |
| 1103 | src/decorator/string/IsISO31661Alpha3.ts:11 | ConditionalExpression | 1 | test/mutants/IsISO31661Alpha3-ts-m1103.test.ts |
| 1117 | src/decorator/string/IsISO31661Numeric.ts:11 | ConditionalExpression | 1 | test/mutants/IsISO31661Numeric-ts-m1117.test.ts |
| 1142 | src/decorator/string/IsISO8601.ts:31 | OptionalChaining | 1 | test/mutants/IsISO8601-ts-m1142.test.ts |
| 1172 | src/decorator/string/IsISSN.ts:26 | OptionalChaining | 1 | test/mutants/IsISSN-ts-m1172.test.ts |
| 1188 | src/decorator/string/IsIdentityCard.ts:33 | OptionalChaining | 1 | test/mutants/IsIdentityCard-ts-m1188.test.ts |
| 1279 | src/decorator/string/IsMilitaryTime.ts:12 | Regex | 1 | test/mutants/IsMilitaryTime-ts-m1279.test.ts |
| 1280 | src/decorator/string/IsMilitaryTime.ts:12 | Regex | 1 | test/mutants/IsMilitaryTime-ts-m1280.test.ts |
| 1284 | src/decorator/string/IsMilitaryTime.ts:12 | Regex | 1 | test/mutants/IsMilitaryTime-ts-m1284.test.ts |
| 1287 | src/decorator/string/IsMilitaryTime.ts:13 | ConditionalExpression | 1 | test/mutants/IsMilitaryTime-ts-m1287.test.ts |
| 1371 | src/decorator/string/IsNumberString.ts:29 | OptionalChaining | 1 | test/mutants/IsNumberString-ts-m1371.test.ts |
| 1401 | src/decorator/string/IsPassportNumber.ts:25 | OptionalChaining | 1 | test/mutants/IsPassportNumber-ts-m1401.test.ts |
| 1432 | src/decorator/string/IsPhoneNumber.ts:50 | OptionalChaining | 1 | test/mutants/IsPhoneNumber-ts-m1432.test.ts |
| 1462 | src/decorator/string/IsPostalCode.ts:29 | OptionalChaining | 1 | test/mutants/IsPostalCode-ts-m1462.test.ts |
| 1493 | src/decorator/string/IsRgbColor.ts:32 | OptionalChaining | 1 | test/mutants/IsRgbColor-ts-m1493.test.ts |
| 1547 | src/decorator/string/IsTimeZone.ts:13 | BooleanLiteral | 1 | test/mutants/IsTimeZone-ts-m1547.test.ts |
| 1552 | src/decorator/string/IsTimeZone.ts:21 | BooleanLiteral | 1 | test/mutants/IsTimeZone-ts-m1552.test.ts |
| 1579 | src/decorator/string/IsUUID.ts:37 | OptionalChaining | 1 | test/mutants/IsUUID-ts-m1579.test.ts |
| 1609 | src/decorator/string/IsUrl.ts:26 | OptionalChaining | 1 | test/mutants/IsUrl-ts-m1609.test.ts |
| 1640 | src/decorator/string/Length.ts:25 | OptionalChaining | 1 | test/mutants/Length-ts-m1640.test.ts |
| 1641 | src/decorator/string/Length.ts:25 | OptionalChaining | 1 | test/mutants/Length-ts-m1641.test.ts |
| 1643 | src/decorator/string/Length.ts:27 | ConditionalExpression | 1 | test/mutants/Length-ts-m1643.test.ts |
| 1645 | src/decorator/string/Length.ts:27 | LogicalOperator | 1 | test/mutants/Length-ts-m1645.test.ts |
| 1646 | src/decorator/string/Length.ts:27 | ConditionalExpression | 1 | test/mutants/Length-ts-m1646.test.ts |
| 1648 | src/decorator/string/Length.ts:27 | OptionalChaining | 1 | test/mutants/Length-ts-m1648.test.ts |
| 1649 | src/decorator/string/Length.ts:27 | ConditionalExpression | 1 | test/mutants/Length-ts-m1649.test.ts |
| 1651 | src/decorator/string/Length.ts:27 | OptionalChaining | 1 | test/mutants/Length-ts-m1651.test.ts |
| 1652 | src/decorator/string/Length.ts:28 | ConditionalExpression | 1 | test/mutants/Length-ts-m1652.test.ts |
| 1654 | src/decorator/string/Length.ts:28 | LogicalOperator | 1 | test/mutants/Length-ts-m1654.test.ts |
| 1657 | src/decorator/string/Length.ts:28 | OptionalChaining | 1 | test/mutants/Length-ts-m1657.test.ts |
| 1658 | src/decorator/string/Length.ts:28 | ConditionalExpression | 1 | test/mutants/Length-ts-m1658.test.ts |
| 1660 | src/decorator/string/Length.ts:28 | OptionalChaining | 1 | test/mutants/Length-ts-m1660.test.ts |
| 1668 | src/decorator/string/Length.ts:29 | EqualityOperator | 1 | test/mutants/Length-ts-m1668.test.ts |
| 1673 | src/decorator/string/Length.ts:31 | ConditionalExpression | 1 | test/mutants/Length-ts-m1673.test.ts |
| 1675 | src/decorator/string/Length.ts:31 | LogicalOperator | 1 | test/mutants/Length-ts-m1675.test.ts |
| 1676 | src/decorator/string/Length.ts:31 | ConditionalExpression | 1 | test/mutants/Length-ts-m1676.test.ts |
| 1677 | src/decorator/string/Length.ts:31 | EqualityOperator | 1 | test/mutants/Length-ts-m1677.test.ts |
| 1705 | src/decorator/string/Matches.ts:40 | OptionalChaining | 1 | test/mutants/Matches-ts-m1705.test.ts |
| 1722 | src/decorator/string/MaxLength.ts:25 | OptionalChaining | 1 | test/mutants/MaxLength-ts-m1722.test.ts |
| 1739 | src/decorator/string/MinLength.ts:25 | OptionalChaining | 1 | test/mutants/MinLength-ts-m1739.test.ts |
| 1756 | src/decorator/string/NotContains.ts:25 | OptionalChaining | 1 | test/mutants/NotContains-ts-m1756.test.ts |
| 1761 | src/decorator/string/is-iso4217-currency-code.ts:11 | ConditionalExpression | 1 | test/mutants/is-iso4217-currency-code-ts-m1761.test.ts |
| 1790 | src/decorator/string/is-tax-id.ts:33 | OptionalChaining | 1 | test/mutants/is-tax-id-ts-m1790.test.ts |
| 1795 | src/decorator/string/isISO6391.ts:11 | ConditionalExpression | 1 | test/mutants/isISO6391-ts-m1795.test.ts |
| 1853 | src/decorator/typechecker/IsEnum.ts:32 | OptionalChaining | 1 | test/mutants/IsEnum-ts-m1853.test.ts |
| 1894 | src/decorator/typechecker/IsNumber.ts:31 | ConditionalExpression | 1 | test/mutants/IsNumber-ts-m1894.test.ts |
| 1896 | src/decorator/typechecker/IsNumber.ts:31 | EqualityOperator | 1 | test/mutants/IsNumber-ts-m1896.test.ts |
| 1899 | src/decorator/typechecker/IsNumber.ts:33 | ConditionalExpression | 1 | test/mutants/IsNumber-ts-m1899.test.ts |
| 1905 | src/decorator/typechecker/IsNumber.ts:36 | ConditionalExpression | 1 | test/mutants/IsNumber-ts-m1905.test.ts |
| 1909 | src/decorator/typechecker/IsNumber.ts:37 | BooleanLiteral | 1 | test/mutants/IsNumber-ts-m1909.test.ts |
| 1915 | src/decorator/typechecker/IsNumber.ts:53 | OptionalChaining | 1 | test/mutants/IsNumber-ts-m1915.test.ts |
| 1932 | src/decorator/typechecker/IsObject.ts:11 | ConditionalExpression | 1 | test/mutants/IsObject-ts-m1932.test.ts |
| 1960 | src/metadata/MetadataStorage.ts:19 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m1960.test.ts |
| 1961 | src/metadata/MetadataStorage.ts:19 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m1961.test.ts |
| 1975 | src/metadata/MetadataStorage.ts:53 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m1975.test.ts |
| 2009 | src/metadata/MetadataStorage.ts:98 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2009.test.ts |
| 2011 | src/metadata/MetadataStorage.ts:98 | LogicalOperator | 1 | test/mutants/MetadataStorage-ts-m2011.test.ts |
| 2053 | src/metadata/MetadataStorage.ts:120 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2053.test.ts |
| 2057 | src/metadata/MetadataStorage.ts:124 | MethodExpression | 1 | test/mutants/MetadataStorage-ts-m2057.test.ts |
| 2073 | src/metadata/MetadataStorage.ts:130 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2073.test.ts |
| 2074 | src/metadata/MetadataStorage.ts:130 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2074.test.ts |
| 2077 | src/metadata/MetadataStorage.ts:131 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2077.test.ts |
| 2080 | src/metadata/MetadataStorage.ts:132 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2080.test.ts |
| 2096 | src/metadata/MetadataStorage.ts:139 | MethodExpression | 1 | test/mutants/MetadataStorage-ts-m2096.test.ts |
| 2101 | src/metadata/MetadataStorage.ts:142 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2101.test.ts |
| 2129 | src/register-decorator.ts:56 | ConditionalExpression | 1 | test/mutants/register-decorator-ts-m2129.test.ts |
| 2130 | src/register-decorator.ts:56 | EqualityOperator | 1 | test/mutants/register-decorator-ts-m2130.test.ts |
| 2137 | src/register-decorator.ts:67 | ConditionalExpression | 1 | test/mutants/register-decorator-ts-m2137.test.ts |
| 2152 | src/utils/get-global.util.ts:8 | ConditionalExpression | 1 | test/mutants/get-global-util-ts-m2152.test.ts |
| 2154 | src/utils/get-global.util.ts:8 | EqualityOperator | 1 | test/mutants/get-global-util-ts-m2154.test.ts |
| 2175 | src/utils/is-promise.util.ts:4 | LogicalOperator | 1 | test/mutants/is-promise-util-ts-m2175.test.ts |
| 2176 | src/utils/is-promise.util.ts:4 | ConditionalExpression | 1 | test/mutants/is-promise-util-ts-m2176.test.ts |
| 2177 | src/utils/is-promise.util.ts:4 | LogicalOperator | 1 | test/mutants/is-promise-util-ts-m2177.test.ts |
| 2178 | src/utils/is-promise.util.ts:4 | ConditionalExpression | 1 | test/mutants/is-promise-util-ts-m2178.test.ts |
| 2180 | src/utils/is-promise.util.ts:4 | ConditionalExpression | 1 | test/mutants/is-promise-util-ts-m2180.test.ts |
| 2183 | src/utils/is-promise.util.ts:4 | ConditionalExpression | 1 | test/mutants/is-promise-util-ts-m2183.test.ts |
| 2230 | src/validation/ValidationExecutor.ts:46 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2230.test.ts |
| 2231 | src/validation/ValidationExecutor.ts:46 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2231.test.ts |
| 2232 | src/validation/ValidationExecutor.ts:46 | LogicalOperator | 1 | test/mutants/ValidationExecutor-ts-m2232.test.ts |
| 2233 | src/validation/ValidationExecutor.ts:46 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2233.test.ts |
| 2249 | src/validation/ValidationExecutor.ts:56 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2249.test.ts |
| 2254 | src/validation/ValidationExecutor.ts:56 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2254.test.ts |
| 2269 | src/validation/ValidationExecutor.ts:74 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2269.test.ts |
| 2303 | src/validation/ValidationExecutor.ts:101 | ConditionalExpression | 2 | test/mutants/ValidationExecutor-ts-m2303.test.ts |
| 2311 | src/validation/ValidationExecutor.ts:106 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2311.test.ts |
| 2313 | src/validation/ValidationExecutor.ts:106 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2313.test.ts |
| 2366 | src/validation/ValidationExecutor.ts:178 | MethodExpression | 1 | test/mutants/ValidationExecutor-ts-m2366.test.ts |
| 2368 | src/validation/ValidationExecutor.ts:178 | ConditionalExpression | 2 | test/mutants/ValidationExecutor-ts-m2368.test.ts |
| 2389 | src/validation/ValidationExecutor.ts:196 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2389.test.ts |
| 2393 | src/validation/ValidationExecutor.ts:196 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2393.test.ts |
| 2394 | src/validation/ValidationExecutor.ts:196 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2394.test.ts |
| 2397 | src/validation/ValidationExecutor.ts:196 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2397.test.ts |
| 2400 | src/validation/ValidationExecutor.ts:200 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2400.test.ts |
| 2404 | src/validation/ValidationExecutor.ts:200 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2404.test.ts |
| 2405 | src/validation/ValidationExecutor.ts:200 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2405.test.ts |
| 2406 | src/validation/ValidationExecutor.ts:200 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2406.test.ts |
| 2407 | src/validation/ValidationExecutor.ts:200 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2407.test.ts |
| 2408 | src/validation/ValidationExecutor.ts:200 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2408.test.ts |
| 2411 | src/validation/ValidationExecutor.ts:205 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2411.test.ts |
| 2416 | src/validation/ValidationExecutor.ts:205 | LogicalOperator | 1 | test/mutants/ValidationExecutor-ts-m2416.test.ts |
| 2417 | src/validation/ValidationExecutor.ts:205 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2417.test.ts |
| 2419 | src/validation/ValidationExecutor.ts:205 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2419.test.ts |
| 2423 | src/validation/ValidationExecutor.ts:207 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2423.test.ts |
| 2439 | src/validation/ValidationExecutor.ts:225 | ConditionalExpression | 2 | test/mutants/ValidationExecutor-ts-m2439.test.ts |
| 2441 | src/validation/ValidationExecutor.ts:226 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2441.test.ts |
| 2444 | src/validation/ValidationExecutor.ts:231 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2444.test.ts |
| 2480 | src/validation/ValidationExecutor.ts:268 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2480.test.ts |
| 2509 | src/validation/ValidationExecutor.ts:282 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2509.test.ts |
| 2512 | src/validation/ValidationExecutor.ts:285 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2512.test.ts |
| 2516 | src/validation/ValidationExecutor.ts:286 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2516.test.ts |
| 2519 | src/validation/ValidationExecutor.ts:289 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2519.test.ts |
| 2520 | src/validation/ValidationExecutor.ts:289 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2520.test.ts |
| 2531 | src/validation/ValidationExecutor.ts:314 | ConditionalExpression | 2 | test/mutants/ValidationExecutor-ts-m2531.test.ts |
| 2539 | src/validation/ValidationExecutor.ts:322 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2539.test.ts |
| 2614 | src/validation/ValidationExecutor.ts:392 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2614.test.ts |
| 2634 | src/validation/ValidationExecutor.ts:422 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2634.test.ts |
| 2638 | src/validation/ValidationExecutor.ts:422 | LogicalOperator | 1 | test/mutants/ValidationExecutor-ts-m2638.test.ts |
| 2660 | src/validation/ValidationTypes.ts:18 | ConditionalExpression | 2 | test/mutants/ValidationTypes-ts-m2660.test.ts |
| 2662 | src/validation/ValidationTypes.ts:18 | ConditionalExpression | 1 | test/mutants/ValidationTypes-ts-m2662.test.ts |
| 2665 | src/validation/ValidationTypes.ts:19 | ConditionalExpression | 1 | test/mutants/ValidationTypes-ts-m2665.test.ts |
| 2687 | src/validation/ValidationUtils.ts:26 | ConditionalExpression | 1 | test/mutants/ValidationUtils-ts-m2687.test.ts |
| 2701 | src/validation/ValidationUtils.ts:40 | ConditionalExpression | 1 | test/mutants/ValidationUtils-ts-m2701.test.ts |
| 2703 | src/validation/ValidationUtils.ts:40 | LogicalOperator | 1 | test/mutants/ValidationUtils-ts-m2703.test.ts |
| 2704 | src/validation/ValidationUtils.ts:40 | ConditionalExpression | 1 | test/mutants/ValidationUtils-ts-m2704.test.ts |
| 2705 | src/validation/ValidationUtils.ts:40 | LogicalOperator | 1 | test/mutants/ValidationUtils-ts-m2705.test.ts |
| 2706 | src/validation/ValidationUtils.ts:40 | ConditionalExpression | 1 | test/mutants/ValidationUtils-ts-m2706.test.ts |
| 2707 | src/validation/ValidationUtils.ts:40 | LogicalOperator | 1 | test/mutants/ValidationUtils-ts-m2707.test.ts |
| 2716 | src/validation/ValidationUtils.ts:46 | ConditionalExpression | 1 | test/mutants/ValidationUtils-ts-m2716.test.ts |
| 2718 | src/validation/ValidationUtils.ts:47 | ConditionalExpression | 1 | test/mutants/ValidationUtils-ts-m2718.test.ts |
| 2729 | src/validation/Validator.ts:78 | ConditionalExpression | 1 | test/mutants/Validator-ts-m2729.test.ts |
| 2730 | src/validation/Validator.ts:78 | ConditionalExpression | 1 | test/mutants/Validator-ts-m2730.test.ts |
| 2731 | src/validation/Validator.ts:78 | EqualityOperator | 1 | test/mutants/Validator-ts-m2731.test.ts |
| 2737 | src/validation/Validator.ts:82 | BooleanLiteral | 1 | test/mutants/Validator-ts-m2737.test.ts |
| 2746 | src/validation/Validator.ts:102 | ConditionalExpression | 1 | test/mutants/Validator-ts-m2746.test.ts |
| 20 | src/container.ts:53 | ConditionalExpression | 1 | test/mutants/container-ts-m20.test.ts |
| 21 | src/container.ts:53 | ConditionalExpression | 1 | test/mutants/container-ts-m21.test.ts |
| 22 | src/container.ts:53 | LogicalOperator | 1 | test/mutants/container-ts-m22.test.ts |
| 23 | src/container.ts:53 | BooleanLiteral | 1 | test/mutants/container-ts-m23.test.ts |
| 24 | src/container.ts:53 | BooleanLiteral | 1 | test/mutants/container-ts-m24.test.ts |
| 26 | src/container.ts:55 | ConditionalExpression | 1 | test/mutants/container-ts-m26.test.ts |
| 27 | src/container.ts:55 | ConditionalExpression | 1 | test/mutants/container-ts-m27.test.ts |
| 28 | src/container.ts:55 | LogicalOperator | 1 | test/mutants/container-ts-m28.test.ts |
| 29 | src/container.ts:55 | BooleanLiteral | 1 | test/mutants/container-ts-m29.test.ts |
| 30 | src/container.ts:55 | BooleanLiteral | 1 | test/mutants/container-ts-m30.test.ts |
| 378 | src/decorator/common/Validate.ts:17 | BooleanLiteral | 1 | test/mutants/Validate-ts-m378.test.ts |
| 379 | src/decorator/common/Validate.ts:17 | ConditionalExpression | 1 | test/mutants/Validate-ts-m379.test.ts |
| 380 | src/decorator/common/Validate.ts:17 | ConditionalExpression | 1 | test/mutants/Validate-ts-m380.test.ts |
| 1075 | src/decorator/string/IsISIN.ts:12 | ConditionalExpression | 1 | test/mutants/IsISIN-ts-m1075.test.ts |
| 1076 | src/decorator/string/IsISIN.ts:12 | ConditionalExpression | 1 | test/mutants/IsISIN-ts-m1076.test.ts |
| 1315 | src/decorator/string/IsMobilePhone.ts:25 | ConditionalExpression | 1 | test/mutants/IsMobilePhone-ts-m1315.test.ts |
| 1316 | src/decorator/string/IsMobilePhone.ts:25 | ConditionalExpression | 1 | test/mutants/IsMobilePhone-ts-m1316.test.ts |
| 1326 | src/decorator/string/IsMobilePhone.ts:50 | OptionalChaining | 1 | test/mutants/IsMobilePhone-ts-m1326.test.ts |
| 1327 | src/decorator/string/IsMobilePhone.ts:50 | OptionalChaining | 1 | test/mutants/IsMobilePhone-ts-m1327.test.ts |
| 1437 | src/decorator/string/IsPort.ts:11 | ConditionalExpression | 1 | test/mutants/IsPort-ts-m1437.test.ts |
| 1438 | src/decorator/string/IsPort.ts:11 | ConditionalExpression | 1 | test/mutants/IsPort-ts-m1438.test.ts |
| 2063 | src/metadata/MetadataStorage.ts:126 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m2063.test.ts |
| 2075 | src/metadata/MetadataStorage.ts:130 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m2075.test.ts |
| 2078 | src/metadata/MetadataStorage.ts:131 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m2078.test.ts |
| 2082 | src/metadata/MetadataStorage.ts:132 | ConditionalExpression | 2 | test/mutants/MetadataStorage-ts-m2082.test.ts |
| 2083 | src/metadata/MetadataStorage.ts:132 | EqualityOperator | 2 | test/mutants/MetadataStorage-ts-m2083.test.ts |
| 2084 | src/metadata/MetadataStorage.ts:132 | EqualityOperator | 1 | test/mutants/MetadataStorage-ts-m2084.test.ts |
| 2085 | src/metadata/MetadataStorage.ts:133 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2085.test.ts |
| 2086 | src/metadata/MetadataStorage.ts:133 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2086.test.ts |
| 2087 | src/metadata/MetadataStorage.ts:133 | LogicalOperator | 1 | test/mutants/MetadataStorage-ts-m2087.test.ts |
| 2088 | src/metadata/MetadataStorage.ts:133 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m2088.test.ts |
| 2089 | src/metadata/MetadataStorage.ts:133 | BooleanLiteral | 1 | test/mutants/MetadataStorage-ts-m2089.test.ts |
| 2091 | src/metadata/MetadataStorage.ts:133 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2091.test.ts |
| 2092 | src/metadata/MetadataStorage.ts:133 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2092.test.ts |
| 2093 | src/metadata/MetadataStorage.ts:133 | EqualityOperator | 1 | test/mutants/MetadataStorage-ts-m2093.test.ts |
| 2094 | src/metadata/MetadataStorage.ts:133 | UnaryOperator | 1 | test/mutants/MetadataStorage-ts-m2094.test.ts |
| 2105 | src/metadata/MetadataStorage.ts:143 | ConditionalExpression | 1 | test/mutants/MetadataStorage-ts-m2105.test.ts |
| 2106 | src/metadata/MetadataStorage.ts:143 | EqualityOperator | 1 | test/mutants/MetadataStorage-ts-m2106.test.ts |
| 2157 | src/utils/get-global.util.ts:12 | ConditionalExpression | 1 | test/mutants/get-global-util-ts-m2157.test.ts |
| 2162 | src/utils/get-global.util.ts:18 | ConditionalExpression | 1 | test/mutants/get-global-util-ts-m2162.test.ts |
| 2163 | src/utils/get-global.util.ts:18 | ConditionalExpression | 1 | test/mutants/get-global-util-ts-m2163.test.ts |
| 2164 | src/utils/get-global.util.ts:18 | EqualityOperator | 1 | test/mutants/get-global-util-ts-m2164.test.ts |
| 2167 | src/utils/get-global.util.ts:26 | ConditionalExpression | 1 | test/mutants/get-global-util-ts-m2167.test.ts |
| 2168 | src/utils/get-global.util.ts:26 | ConditionalExpression | 1 | test/mutants/get-global-util-ts-m2168.test.ts |
| 2169 | src/utils/get-global.util.ts:26 | EqualityOperator | 1 | test/mutants/get-global-util-ts-m2169.test.ts |
| 2234 | src/validation/ValidationExecutor.ts:46 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2234.test.ts |
| 2235 | src/validation/ValidationExecutor.ts:46 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2235.test.ts |
| 2236 | src/validation/ValidationExecutor.ts:46 | OptionalChaining | 1 | test/mutants/ValidationExecutor-ts-m2236.test.ts |
| 2237 | src/validation/ValidationExecutor.ts:46 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2237.test.ts |
| 2278 | src/validation/ValidationExecutor.ts:76 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2278.test.ts |
| 2279 | src/validation/ValidationExecutor.ts:76 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2279.test.ts |
| 2280 | src/validation/ValidationExecutor.ts:77 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2280.test.ts |
| 2281 | src/validation/ValidationExecutor.ts:77 | EqualityOperator | 1 | test/mutants/ValidationExecutor-ts-m2281.test.ts |
| 2282 | src/validation/ValidationExecutor.ts:77 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2282.test.ts |
| 2455 | src/validation/ValidationExecutor.ts:234 | ConditionalExpression | 1 | test/mutants/ValidationExecutor-ts-m2455.test.ts |
| 2456 | src/validation/ValidationExecutor.ts:234 | EqualityOperator | 2 | test/mutants/ValidationExecutor-ts-m2456.test.ts |
| 2457 | src/validation/ValidationExecutor.ts:234 | BooleanLiteral | 1 | test/mutants/ValidationExecutor-ts-m2457.test.ts |
| 2551 | src/validation/ValidationExecutor.ts:329 | LogicalOperator | 2 | test/mutants/ValidationExecutor-ts-m2551.test.ts |
| 618 | src/decorator/object/IsNotEmptyObject.ts:40 | ArrayDeclaration | 1 | test/mutants/IsNotEmptyObject-ts-m618.test.ts |
| 650 | src/decorator/string/IsAlpha.ts:24 | ArrayDeclaration | 1 | test/mutants/IsAlpha-ts-m650.test.ts |
| 666 | src/decorator/string/IsAlphanumeric.ts:27 | ArrayDeclaration | 1 | test/mutants/IsAlphanumeric-ts-m666.test.ts |
| 814 | src/decorator/string/IsCurrency.ts:27 | ArrayDeclaration | 1 | test/mutants/IsCurrency-ts-m814.test.ts |
| 838 | src/decorator/string/IsDateString.ts:25 | ArrayDeclaration | 1 | test/mutants/IsDateString-ts-m838.test.ts |
| 883 | src/decorator/string/IsEmail.ts:27 | ArrayDeclaration | 1 | test/mutants/IsEmail-ts-m883.test.ts |
| 913 | src/decorator/string/IsFQDN.ts:24 | ArrayDeclaration | 1 | test/mutants/IsFQDN-ts-m913.test.ts |
| 1051 | src/decorator/string/IsIP.ts:27 | ArrayDeclaration | 1 | test/mutants/IsIP-ts-m1051.test.ts |
| 1258 | src/decorator/string/IsMacAddress.ts:37 | ArrayDeclaration | 1 | test/mutants/IsMacAddress-ts-m1258.test.ts |
| 1368 | src/decorator/string/IsNumberString.ts:27 | ArrayDeclaration | 1 | test/mutants/IsNumberString-ts-m1368.test.ts |
| 1429 | src/decorator/string/IsPhoneNumber.ts:48 | ArrayDeclaration | 1 | test/mutants/IsPhoneNumber-ts-m1429.test.ts |
| 1487 | src/decorator/string/IsRgbColor.ts:15 | ObjectLiteral | 1 | test/mutants/IsRgbColor-ts-m1487.test.ts |
| 1490 | src/decorator/string/IsRgbColor.ts:30 | ArrayDeclaration | 1 | test/mutants/IsRgbColor-ts-m1490.test.ts |
| 1549 | src/decorator/string/IsTimeZone.ts:17 | ObjectLiteral | 1 | test/mutants/IsTimeZone-ts-m1549.test.ts |
| 1606 | src/decorator/string/IsUrl.ts:24 | ArrayDeclaration | 1 | test/mutants/IsUrl-ts-m1606.test.ts |
| 2427 | src/validation/ValidationExecutor.ts:215 | CallExpression | 2 | test/mutants/ValidationExecutor-ts-m2427.test.ts |
| 2522 | src/validation/ValidationExecutor.ts:293 | CallExpression | 1 | test/mutants/ValidationExecutor-ts-m2522.test.ts |
| 1323 | src/decorator/string/IsMobilePhone.ts:48 | ArrayDeclaration | 1 | test/mutants/IsMobilePhone-ts-m1323.test.ts |
| 1977 | src/metadata/MetadataStorage.ts:54 | CallExpression | 1 | test/mutants/MetadataStorage-ts-m1977.test.ts |
| 2758 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:12 | CallExpression | 1 | test/mutants/ValidationSchemaToMetadataTransformer-ts-m2758.test.ts |
| 2760 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:13 | CallExpression | 1 | test/mutants/ValidationSchemaToMetadataTransformer-ts-m2760.test.ts |
| 2762 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:14 | ObjectLiteral | 1 | test/mutants/ValidationSchemaToMetadataTransformer-ts-m2762.test.ts |
| 2764 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:29 | CallExpression | 1 | test/mutants/ValidationSchemaToMetadataTransformer-ts-m2764.test.ts |
| 256 | src/decorator/common/IsLatLong.ts:24 | ArrowFunction | 1 | test/mutants/IsLatLong-ts-m256.test.ts |
| 276 | src/decorator/common/IsLatitude.ts:24 | ArrowFunction | 1 | test/mutants/IsLatitude-ts-m276.test.ts |
| 296 | src/decorator/common/IsLongitude.ts:24 | ArrowFunction | 1 | test/mutants/IsLongitude-ts-m296.test.ts |
| 1099 | src/decorator/string/IsISO31661Alpha2.ts:24 | ArrowFunction | 1 | test/mutants/IsISO31661Alpha2-ts-m1099.test.ts |
| 1113 | src/decorator/string/IsISO31661Alpha3.ts:24 | ArrowFunction | 1 | test/mutants/IsISO31661Alpha3-ts-m1113.test.ts |
| 1127 | src/decorator/string/IsISO31661Numeric.ts:24 | ArrowFunction | 1 | test/mutants/IsISO31661Numeric-ts-m1127.test.ts |
| 1297 | src/decorator/string/IsMilitaryTime.ts:27 | ArrowFunction | 1 | test/mutants/IsMilitaryTime-ts-m1297.test.ts |
| 1433 | src/decorator/string/IsPhoneNumber.ts:52 | ArrowFunction | 1 | test/mutants/IsPhoneNumber-ts-m1433.test.ts |
| 1551 | src/decorator/string/IsTimeZone.ts:20 | BlockStatement | 1 | test/mutants/IsTimeZone-ts-m1551.test.ts |
| 1557 | src/decorator/string/IsTimeZone.ts:36 | ArrowFunction | 1 | test/mutants/IsTimeZone-ts-m1557.test.ts |
| 1771 | src/decorator/string/is-iso4217-currency-code.ts:24 | ArrowFunction | 1 | test/mutants/is-iso4217-currency-code-ts-m1771.test.ts |
| 1805 | src/decorator/string/isISO6391.ts:24 | ArrowFunction | 1 | test/mutants/isISO6391-ts-m1805.test.ts |
| 1897 | src/decorator/typechecker/IsNumber.ts:31 | BlockStatement | 1 | test/mutants/IsNumber-ts-m1897.test.ts |
| 1902 | src/decorator/typechecker/IsNumber.ts:33 | BlockStatement | 1 | test/mutants/IsNumber-ts-m1902.test.ts |
| 1908 | src/decorator/typechecker/IsNumber.ts:36 | BlockStatement | 1 | test/mutants/IsNumber-ts-m1908.test.ts |
| 2099 | src/metadata/MetadataStorage.ts:140 | BlockStatement | 2 | test/mutants/MetadataStorage-ts-m2099.test.ts |
| 2398 | src/validation/ValidationExecutor.ts:196 | BlockStatement | 1 | test/mutants/ValidationExecutor-ts-m2398.test.ts |
| 2409 | src/validation/ValidationExecutor.ts:200 | BlockStatement | 1 | test/mutants/ValidationExecutor-ts-m2409.test.ts |
| 2424 | src/validation/ValidationExecutor.ts:208 | BlockStatement | 1 | test/mutants/ValidationExecutor-ts-m2424.test.ts |
| 2534 | src/validation/ValidationExecutor.ts:316 | ArrowFunction | 1 | test/mutants/ValidationExecutor-ts-m2534.test.ts |
| 2537 | src/validation/ValidationExecutor.ts:321 | ArrowFunction | 2 | test/mutants/ValidationExecutor-ts-m2537.test.ts |
| 25 | src/container.ts:54 | BlockStatement | 1 | test/mutants/container-ts-m25.test.ts |
| 377 | src/decorator/common/Validate.ts:15 | BlockStatement | 1 | test/mutants/Validate-ts-m377.test.ts |
| 585 | src/decorator/object/IsInstance.ts:31 | BlockStatement | 1 | test/mutants/IsInstance-ts-m585.test.ts |
| 1084 | src/decorator/string/IsISIN.ts:24 | ArrowFunction | 1 | test/mutants/IsISIN-ts-m1084.test.ts |
| 1085 | src/decorator/string/IsISIN.ts:26 | ArrowFunction | 1 | test/mutants/IsISIN-ts-m1085.test.ts |
| 1325 | src/decorator/string/IsMobilePhone.ts:50 | ArrowFunction | 1 | test/mutants/IsMobilePhone-ts-m1325.test.ts |
| 1328 | src/decorator/string/IsMobilePhone.ts:51 | ArrowFunction | 1 | test/mutants/IsMobilePhone-ts-m1328.test.ts |
| 1446 | src/decorator/string/IsPort.ts:22 | ArrowFunction | 1 | test/mutants/IsPort-ts-m1446.test.ts |
| 1447 | src/decorator/string/IsPort.ts:23 | ArrowFunction | 1 | test/mutants/IsPort-ts-m1447.test.ts |
| 1962 | src/metadata/MetadataStorage.ts:29 | BlockStatement | 1 | test/mutants/MetadataStorage-ts-m1962.test.ts |
| 1964 | src/metadata/MetadataStorage.ts:31 | ArrowFunction | 1 | test/mutants/MetadataStorage-ts-m1964.test.ts |
| 1976 | src/metadata/MetadataStorage.ts:53 | BlockStatement | 1 | test/mutants/MetadataStorage-ts-m1976.test.ts |
| 2090 | src/metadata/MetadataStorage.ts:133 | ArrowFunction | 1 | test/mutants/MetadataStorage-ts-m2090.test.ts |
| 2132 | src/register-decorator.ts:56 | BlockStatement | 1 | test/mutants/register-decorator-ts-m2132.test.ts |
| 2166 | src/utils/get-global.util.ts:18 | BlockStatement | 1 | test/mutants/get-global-util-ts-m2166.test.ts |
| 2171 | src/utils/get-global.util.ts:26 | BlockStatement | 1 | test/mutants/get-global-util-ts-m2171.test.ts |
| 2759 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:12 | BlockStatement | 1 | test/mutants/ValidationSchemaToMetadataTransformer-ts-m2759.test.ts |
| 2761 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:13 | BlockStatement | 1 | test/mutants/ValidationSchemaToMetadataTransformer-ts-m2761.test.ts |
| 2238 | src/validation/ValidationExecutor.ts:46 | BlockStatement | 1 | test/mutants/ValidationExecutor-ts-m2238.test.ts |
| 2548 | src/validation/ValidationExecutor.ts:326 | BlockStatement | 2 | test/mutants/ValidationExecutor-ts-m2548.test.ts |
| 48 | src/decorator/ValidationOptions.ts:44 | StringLiteral | 1 | test/mutants/ValidationOptions-ts-m48.test.ts |
| 49 | src/decorator/ValidationOptions.ts:44 | StringLiteral | 1 | test/mutants/ValidationOptions-ts-m49.test.ts |
| 50 | src/decorator/ValidationOptions.ts:44 | StringLiteral | 1 | test/mutants/ValidationOptions-ts-m50.test.ts |
| 51 | src/decorator/ValidationOptions.ts:44 | StringLiteral | 1 | test/mutants/ValidationOptions-ts-m51.test.ts |
| 52 | src/decorator/ValidationOptions.ts:44 | StringLiteral | 1 | test/mutants/ValidationOptions-ts-m52.test.ts |
| 244 | src/decorator/common/IsLatLong.ts:5 | StringLiteral | 1 | test/mutants/IsLatLong-ts-m244.test.ts |
| 257 | src/decorator/common/IsLatLong.ts:24 | StringLiteral | 1 | test/mutants/IsLatLong-ts-m257.test.ts |
| 258 | src/decorator/common/IsLatitude.ts:5 | StringLiteral | 1 | test/mutants/IsLatitude-ts-m258.test.ts |
| 277 | src/decorator/common/IsLatitude.ts:24 | StringLiteral | 1 | test/mutants/IsLatitude-ts-m277.test.ts |
| 278 | src/decorator/common/IsLongitude.ts:5 | StringLiteral | 1 | test/mutants/IsLongitude-ts-m278.test.ts |
| 297 | src/decorator/common/IsLongitude.ts:24 | StringLiteral | 1 | test/mutants/IsLongitude-ts-m297.test.ts |
| 338 | src/decorator/common/IsOptional.ts:7 | StringLiteral | 1 | test/mutants/IsOptional-ts-m338.test.ts |
| 413 | src/decorator/common/ValidateNested.ts:12 | StringLiteral | 1 | test/mutants/ValidateNested-ts-m413.test.ts |
| 1073 | src/decorator/string/IsISIN.ts:5 | StringLiteral | 1 | test/mutants/IsISIN-ts-m1073.test.ts |
| 1087 | src/decorator/string/IsISO31661Alpha2.ts:5 | StringLiteral | 1 | test/mutants/IsISO31661Alpha2-ts-m1087.test.ts |
| 1100 | src/decorator/string/IsISO31661Alpha2.ts:24 | StringLiteral | 1 | test/mutants/IsISO31661Alpha2-ts-m1100.test.ts |
| 1101 | src/decorator/string/IsISO31661Alpha3.ts:5 | StringLiteral | 1 | test/mutants/IsISO31661Alpha3-ts-m1101.test.ts |
| 1114 | src/decorator/string/IsISO31661Alpha3.ts:24 | StringLiteral | 1 | test/mutants/IsISO31661Alpha3-ts-m1114.test.ts |
| 1115 | src/decorator/string/IsISO31661Numeric.ts:5 | StringLiteral | 1 | test/mutants/IsISO31661Numeric-ts-m1115.test.ts |
| 1128 | src/decorator/string/IsISO31661Numeric.ts:24 | StringLiteral | 1 | test/mutants/IsISO31661Numeric-ts-m1128.test.ts |
| 1277 | src/decorator/string/IsMilitaryTime.ts:5 | StringLiteral | 1 | test/mutants/IsMilitaryTime-ts-m1277.test.ts |
| 1298 | src/decorator/string/IsMilitaryTime.ts:27 | StringLiteral | 1 | test/mutants/IsMilitaryTime-ts-m1298.test.ts |
| 1313 | src/decorator/string/IsMobilePhone.ts:6 | StringLiteral | 1 | test/mutants/IsMobilePhone-ts-m1313.test.ts |
| 1404 | src/decorator/string/IsPhoneNumber.ts:5 | StringLiteral | 1 | test/mutants/IsPhoneNumber-ts-m1404.test.ts |
| 1434 | src/decorator/string/IsPhoneNumber.ts:52 | StringLiteral | 1 | test/mutants/IsPhoneNumber-ts-m1434.test.ts |
| 1435 | src/decorator/string/IsPort.ts:5 | StringLiteral | 1 | test/mutants/IsPort-ts-m1435.test.ts |
| 1539 | src/decorator/string/IsTimeZone.ts:4 | StringLiteral | 1 | test/mutants/IsTimeZone-ts-m1539.test.ts |
| 1558 | src/decorator/string/IsTimeZone.ts:36 | StringLiteral | 1 | test/mutants/IsTimeZone-ts-m1558.test.ts |
| 1759 | src/decorator/string/is-iso4217-currency-code.ts:5 | StringLiteral | 1 | test/mutants/is-iso4217-currency-code-ts-m1759.test.ts |
| 1772 | src/decorator/string/is-iso4217-currency-code.ts:24 | StringLiteral | 1 | test/mutants/is-iso4217-currency-code-ts-m1772.test.ts |
| 1793 | src/decorator/string/isISO6391.ts:5 | StringLiteral | 1 | test/mutants/isISO6391-ts-m1793.test.ts |
| 1806 | src/decorator/string/isISO6391.ts:24 | StringLiteral | 1 | test/mutants/isISO6391-ts-m1806.test.ts |

## Pull requests

Each pull request merges only when the SonarQube check and every other check on it pass.

| Mutant | Pull request | Result | Detail |
| --- | --- | --- | --- |
| 18 | [#4](https://github.com/AnvitDevadiga/class-validator/pull/4) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 19 | [#5](https://github.com/AnvitDevadiga/class-validator/pull/5) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 36 | [#6](https://github.com/AnvitDevadiga/class-validator/pull/6) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 37 | [#7](https://github.com/AnvitDevadiga/class-validator/pull/7) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 40 | [#8](https://github.com/AnvitDevadiga/class-validator/pull/8) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 41 | [#9](https://github.com/AnvitDevadiga/class-validator/pull/9) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 42 | [#10](https://github.com/AnvitDevadiga/class-validator/pull/10) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 43 | [#11](https://github.com/AnvitDevadiga/class-validator/pull/11) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 44 | [#12](https://github.com/AnvitDevadiga/class-validator/pull/12) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 45 | [#13](https://github.com/AnvitDevadiga/class-validator/pull/13) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 46 | [#14](https://github.com/AnvitDevadiga/class-validator/pull/14) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 47 | [#15](https://github.com/AnvitDevadiga/class-validator/pull/15) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 60 | [#16](https://github.com/AnvitDevadiga/class-validator/pull/16) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 71 | [#17](https://github.com/AnvitDevadiga/class-validator/pull/17) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 87 | [#18](https://github.com/AnvitDevadiga/class-validator/pull/18) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 103 | [#19](https://github.com/AnvitDevadiga/class-validator/pull/19) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 112 | [#20](https://github.com/AnvitDevadiga/class-validator/pull/20) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 123 | [#21](https://github.com/AnvitDevadiga/class-validator/pull/21) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 189 | [#22](https://github.com/AnvitDevadiga/class-validator/pull/22) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 241 | [#23](https://github.com/AnvitDevadiga/class-validator/pull/23) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 246 | [#24](https://github.com/AnvitDevadiga/class-validator/pull/24) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 248 | [#25](https://github.com/AnvitDevadiga/class-validator/pull/25) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 249 | [#26](https://github.com/AnvitDevadiga/class-validator/pull/26) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 260 | [#27](https://github.com/AnvitDevadiga/class-validator/pull/27) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 262 | [#28](https://github.com/AnvitDevadiga/class-validator/pull/28) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 263 | [#29](https://github.com/AnvitDevadiga/class-validator/pull/29) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 280 | [#30](https://github.com/AnvitDevadiga/class-validator/pull/30) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 282 | [#31](https://github.com/AnvitDevadiga/class-validator/pull/31) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 283 | [#32](https://github.com/AnvitDevadiga/class-validator/pull/32) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 335 | [#33](https://github.com/AnvitDevadiga/class-validator/pull/33) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 344 | [#34](https://github.com/AnvitDevadiga/class-validator/pull/34) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 346 | [#35](https://github.com/AnvitDevadiga/class-validator/pull/35) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 347 | [#36](https://github.com/AnvitDevadiga/class-validator/pull/36) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 349 | [#37](https://github.com/AnvitDevadiga/class-validator/pull/37) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 362 | [#38](https://github.com/AnvitDevadiga/class-validator/pull/38) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 367 | [#39](https://github.com/AnvitDevadiga/class-validator/pull/39) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 368 | [#40](https://github.com/AnvitDevadiga/class-validator/pull/40) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 370 | [#41](https://github.com/AnvitDevadiga/class-validator/pull/41) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 372 | [#42](https://github.com/AnvitDevadiga/class-validator/pull/42) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 376 | [#43](https://github.com/AnvitDevadiga/class-validator/pull/43) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 432 | [#44](https://github.com/AnvitDevadiga/class-validator/pull/44) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 439 | [#45](https://github.com/AnvitDevadiga/class-validator/pull/45) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 449 | [#46](https://github.com/AnvitDevadiga/class-validator/pull/46) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 456 | [#47](https://github.com/AnvitDevadiga/class-validator/pull/47) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 464 | [#48](https://github.com/AnvitDevadiga/class-validator/pull/48) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 465 | [#49](https://github.com/AnvitDevadiga/class-validator/pull/49) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 466 | [#50](https://github.com/AnvitDevadiga/class-validator/pull/50) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 467 | [#51](https://github.com/AnvitDevadiga/class-validator/pull/51) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 478 | [#52](https://github.com/AnvitDevadiga/class-validator/pull/52) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 490 | [#53](https://github.com/AnvitDevadiga/class-validator/pull/53) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 507 | [#54](https://github.com/AnvitDevadiga/class-validator/pull/54) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 525 | [#55](https://github.com/AnvitDevadiga/class-validator/pull/55) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 536 | [#56](https://github.com/AnvitDevadiga/class-validator/pull/56) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 560 | [#57](https://github.com/AnvitDevadiga/class-validator/pull/57) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 568 | [#58](https://github.com/AnvitDevadiga/class-validator/pull/58) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 569 | [#59](https://github.com/AnvitDevadiga/class-validator/pull/59) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 570 | [#60](https://github.com/AnvitDevadiga/class-validator/pull/60) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 578 | [#61](https://github.com/AnvitDevadiga/class-validator/pull/61) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 580 | [#62](https://github.com/AnvitDevadiga/class-validator/pull/62) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 582 | [#63](https://github.com/AnvitDevadiga/class-validator/pull/63) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 611 | [#64](https://github.com/AnvitDevadiga/class-validator/pull/64) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 621 | [#65](https://github.com/AnvitDevadiga/class-validator/pull/65) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 637 | [#66](https://github.com/AnvitDevadiga/class-validator/pull/66) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 653 | [#67](https://github.com/AnvitDevadiga/class-validator/pull/67) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 669 | [#68](https://github.com/AnvitDevadiga/class-validator/pull/68) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 741 | [#69](https://github.com/AnvitDevadiga/class-validator/pull/69) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 786 | [#70](https://github.com/AnvitDevadiga/class-validator/pull/70) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 787 | [#71](https://github.com/AnvitDevadiga/class-validator/pull/71) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 817 | [#72](https://github.com/AnvitDevadiga/class-validator/pull/72) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 856 | [#73](https://github.com/AnvitDevadiga/class-validator/pull/73) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 886 | [#74](https://github.com/AnvitDevadiga/class-validator/pull/74) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 916 | [#75](https://github.com/AnvitDevadiga/class-validator/pull/75) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 921 | [#76](https://github.com/AnvitDevadiga/class-validator/pull/76) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 922 | [#77](https://github.com/AnvitDevadiga/class-validator/pull/77) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 996 | [#78](https://github.com/AnvitDevadiga/class-validator/pull/78) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1054 | [#79](https://github.com/AnvitDevadiga/class-validator/pull/79) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1070 | [#80](https://github.com/AnvitDevadiga/class-validator/pull/80) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1089 | [#81](https://github.com/AnvitDevadiga/class-validator/pull/81) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1103 | [#82](https://github.com/AnvitDevadiga/class-validator/pull/82) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1117 | [#83](https://github.com/AnvitDevadiga/class-validator/pull/83) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1142 | [#84](https://github.com/AnvitDevadiga/class-validator/pull/84) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1172 | [#85](https://github.com/AnvitDevadiga/class-validator/pull/85) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1188 | [#86](https://github.com/AnvitDevadiga/class-validator/pull/86) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1279 | [#87](https://github.com/AnvitDevadiga/class-validator/pull/87) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1280 | [#88](https://github.com/AnvitDevadiga/class-validator/pull/88) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1284 | [#89](https://github.com/AnvitDevadiga/class-validator/pull/89) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1287 | [#90](https://github.com/AnvitDevadiga/class-validator/pull/90) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1371 | [#91](https://github.com/AnvitDevadiga/class-validator/pull/91) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1401 | [#92](https://github.com/AnvitDevadiga/class-validator/pull/92) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1432 | [#93](https://github.com/AnvitDevadiga/class-validator/pull/93) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1462 | [#94](https://github.com/AnvitDevadiga/class-validator/pull/94) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1493 | [#95](https://github.com/AnvitDevadiga/class-validator/pull/95) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1547 | [#96](https://github.com/AnvitDevadiga/class-validator/pull/96) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1552 | [#97](https://github.com/AnvitDevadiga/class-validator/pull/97) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1579 | [#98](https://github.com/AnvitDevadiga/class-validator/pull/98) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1609 | [#99](https://github.com/AnvitDevadiga/class-validator/pull/99) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1640 | [#100](https://github.com/AnvitDevadiga/class-validator/pull/100) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1641 | [#101](https://github.com/AnvitDevadiga/class-validator/pull/101) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1643 | [#102](https://github.com/AnvitDevadiga/class-validator/pull/102) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1645 | [#103](https://github.com/AnvitDevadiga/class-validator/pull/103) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1646 | [#104](https://github.com/AnvitDevadiga/class-validator/pull/104) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1648 | [#105](https://github.com/AnvitDevadiga/class-validator/pull/105) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1649 | [#106](https://github.com/AnvitDevadiga/class-validator/pull/106) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1651 | [#107](https://github.com/AnvitDevadiga/class-validator/pull/107) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1652 | [#108](https://github.com/AnvitDevadiga/class-validator/pull/108) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1654 | [#109](https://github.com/AnvitDevadiga/class-validator/pull/109) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1657 | [#110](https://github.com/AnvitDevadiga/class-validator/pull/110) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1658 | [#111](https://github.com/AnvitDevadiga/class-validator/pull/111) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1660 | [#112](https://github.com/AnvitDevadiga/class-validator/pull/112) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1668 | [#113](https://github.com/AnvitDevadiga/class-validator/pull/113) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1673 | [#114](https://github.com/AnvitDevadiga/class-validator/pull/114) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1675 | [#115](https://github.com/AnvitDevadiga/class-validator/pull/115) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1676 | [#116](https://github.com/AnvitDevadiga/class-validator/pull/116) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1677 | [#117](https://github.com/AnvitDevadiga/class-validator/pull/117) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1705 | [#118](https://github.com/AnvitDevadiga/class-validator/pull/118) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1722 | [#119](https://github.com/AnvitDevadiga/class-validator/pull/119) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1739 | [#120](https://github.com/AnvitDevadiga/class-validator/pull/120) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1756 | [#121](https://github.com/AnvitDevadiga/class-validator/pull/121) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1761 | [#122](https://github.com/AnvitDevadiga/class-validator/pull/122) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1790 | [#123](https://github.com/AnvitDevadiga/class-validator/pull/123) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1795 | [#124](https://github.com/AnvitDevadiga/class-validator/pull/124) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1853 | [#125](https://github.com/AnvitDevadiga/class-validator/pull/125) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1894 | [#126](https://github.com/AnvitDevadiga/class-validator/pull/126) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1896 | [#127](https://github.com/AnvitDevadiga/class-validator/pull/127) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1899 | [#128](https://github.com/AnvitDevadiga/class-validator/pull/128) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1905 | [#129](https://github.com/AnvitDevadiga/class-validator/pull/129) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1909 | [#130](https://github.com/AnvitDevadiga/class-validator/pull/130) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1915 | [#131](https://github.com/AnvitDevadiga/class-validator/pull/131) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1932 | [#132](https://github.com/AnvitDevadiga/class-validator/pull/132) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1960 | [#133](https://github.com/AnvitDevadiga/class-validator/pull/133) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1961 | [#134](https://github.com/AnvitDevadiga/class-validator/pull/134) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1975 | [#135](https://github.com/AnvitDevadiga/class-validator/pull/135) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2009 | [#136](https://github.com/AnvitDevadiga/class-validator/pull/136) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2011 | [#137](https://github.com/AnvitDevadiga/class-validator/pull/137) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2053 | [#138](https://github.com/AnvitDevadiga/class-validator/pull/138) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2057 | [#139](https://github.com/AnvitDevadiga/class-validator/pull/139) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2073 | [#140](https://github.com/AnvitDevadiga/class-validator/pull/140) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2074 | [#141](https://github.com/AnvitDevadiga/class-validator/pull/141) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2077 | [#142](https://github.com/AnvitDevadiga/class-validator/pull/142) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2080 | [#143](https://github.com/AnvitDevadiga/class-validator/pull/143) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2096 | [#144](https://github.com/AnvitDevadiga/class-validator/pull/144) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2101 | [#145](https://github.com/AnvitDevadiga/class-validator/pull/145) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2129 | [#146](https://github.com/AnvitDevadiga/class-validator/pull/146) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2130 | [#147](https://github.com/AnvitDevadiga/class-validator/pull/147) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2137 | [#148](https://github.com/AnvitDevadiga/class-validator/pull/148) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2152 | [#149](https://github.com/AnvitDevadiga/class-validator/pull/149) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2154 | [#150](https://github.com/AnvitDevadiga/class-validator/pull/150) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2175 | [#151](https://github.com/AnvitDevadiga/class-validator/pull/151) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2176 | [#152](https://github.com/AnvitDevadiga/class-validator/pull/152) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2177 | [#153](https://github.com/AnvitDevadiga/class-validator/pull/153) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2178 | [#154](https://github.com/AnvitDevadiga/class-validator/pull/154) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2180 | [#155](https://github.com/AnvitDevadiga/class-validator/pull/155) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2183 | [#156](https://github.com/AnvitDevadiga/class-validator/pull/156) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2230 | [#157](https://github.com/AnvitDevadiga/class-validator/pull/157) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2231 | [#158](https://github.com/AnvitDevadiga/class-validator/pull/158) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2232 | [#159](https://github.com/AnvitDevadiga/class-validator/pull/159) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2233 | [#160](https://github.com/AnvitDevadiga/class-validator/pull/160) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2249 | [#161](https://github.com/AnvitDevadiga/class-validator/pull/161) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2254 | [#162](https://github.com/AnvitDevadiga/class-validator/pull/162) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2269 | [#163](https://github.com/AnvitDevadiga/class-validator/pull/163) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2303 | [#164](https://github.com/AnvitDevadiga/class-validator/pull/164) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2311 | [#165](https://github.com/AnvitDevadiga/class-validator/pull/165) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2313 | [#166](https://github.com/AnvitDevadiga/class-validator/pull/166) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2366 | [#167](https://github.com/AnvitDevadiga/class-validator/pull/167) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2368 | [#168](https://github.com/AnvitDevadiga/class-validator/pull/168) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2389 | [#169](https://github.com/AnvitDevadiga/class-validator/pull/169) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2393 | [#170](https://github.com/AnvitDevadiga/class-validator/pull/170) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2394 | [#171](https://github.com/AnvitDevadiga/class-validator/pull/171) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2397 | [#172](https://github.com/AnvitDevadiga/class-validator/pull/172) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2400 | [#173](https://github.com/AnvitDevadiga/class-validator/pull/173) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2404 | [#174](https://github.com/AnvitDevadiga/class-validator/pull/174) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2405 | [#175](https://github.com/AnvitDevadiga/class-validator/pull/175) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2406 | [#176](https://github.com/AnvitDevadiga/class-validator/pull/176) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2407 | [#177](https://github.com/AnvitDevadiga/class-validator/pull/177) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2408 | [#178](https://github.com/AnvitDevadiga/class-validator/pull/178) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2411 | [#179](https://github.com/AnvitDevadiga/class-validator/pull/179) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2416 | [#180](https://github.com/AnvitDevadiga/class-validator/pull/180) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2417 | [#181](https://github.com/AnvitDevadiga/class-validator/pull/181) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2419 | [#182](https://github.com/AnvitDevadiga/class-validator/pull/182) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2423 | [#183](https://github.com/AnvitDevadiga/class-validator/pull/183) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2439 | [#184](https://github.com/AnvitDevadiga/class-validator/pull/184) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2441 | [#185](https://github.com/AnvitDevadiga/class-validator/pull/185) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2444 | [#186](https://github.com/AnvitDevadiga/class-validator/pull/186) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2480 | [#187](https://github.com/AnvitDevadiga/class-validator/pull/187) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2509 | [#188](https://github.com/AnvitDevadiga/class-validator/pull/188) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2512 | [#189](https://github.com/AnvitDevadiga/class-validator/pull/189) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2516 | [#190](https://github.com/AnvitDevadiga/class-validator/pull/190) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2519 | [#191](https://github.com/AnvitDevadiga/class-validator/pull/191) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2520 | [#192](https://github.com/AnvitDevadiga/class-validator/pull/192) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2531 | [#193](https://github.com/AnvitDevadiga/class-validator/pull/193) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2539 | [#194](https://github.com/AnvitDevadiga/class-validator/pull/194) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2614 | [#195](https://github.com/AnvitDevadiga/class-validator/pull/195) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2634 | [#196](https://github.com/AnvitDevadiga/class-validator/pull/196) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2638 | [#197](https://github.com/AnvitDevadiga/class-validator/pull/197) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2660 | [#198](https://github.com/AnvitDevadiga/class-validator/pull/198) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2662 | [#199](https://github.com/AnvitDevadiga/class-validator/pull/199) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2665 | [#200](https://github.com/AnvitDevadiga/class-validator/pull/200) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2687 | [#201](https://github.com/AnvitDevadiga/class-validator/pull/201) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2701 | [#202](https://github.com/AnvitDevadiga/class-validator/pull/202) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2703 | [#203](https://github.com/AnvitDevadiga/class-validator/pull/203) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2704 | [#204](https://github.com/AnvitDevadiga/class-validator/pull/204) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2705 | [#205](https://github.com/AnvitDevadiga/class-validator/pull/205) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2706 | [#206](https://github.com/AnvitDevadiga/class-validator/pull/206) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2707 | [#207](https://github.com/AnvitDevadiga/class-validator/pull/207) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2716 | [#208](https://github.com/AnvitDevadiga/class-validator/pull/208) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2718 | [#209](https://github.com/AnvitDevadiga/class-validator/pull/209) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2729 | [#210](https://github.com/AnvitDevadiga/class-validator/pull/210) | blocked: a check failed, left open | the required check or another check on the pull request failed |
| 2730 | [#211](https://github.com/AnvitDevadiga/class-validator/pull/211) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2731 | [#212](https://github.com/AnvitDevadiga/class-validator/pull/212) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2737 | [#213](https://github.com/AnvitDevadiga/class-validator/pull/213) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2746 | [#214](https://github.com/AnvitDevadiga/class-validator/pull/214) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 20 | [#215](https://github.com/AnvitDevadiga/class-validator/pull/215) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 21 | [#216](https://github.com/AnvitDevadiga/class-validator/pull/216) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 22 | [#217](https://github.com/AnvitDevadiga/class-validator/pull/217) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 23 | [#218](https://github.com/AnvitDevadiga/class-validator/pull/218) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 24 | [#219](https://github.com/AnvitDevadiga/class-validator/pull/219) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 26 | [#220](https://github.com/AnvitDevadiga/class-validator/pull/220) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 27 | [#221](https://github.com/AnvitDevadiga/class-validator/pull/221) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 28 | [#222](https://github.com/AnvitDevadiga/class-validator/pull/222) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 29 | [#223](https://github.com/AnvitDevadiga/class-validator/pull/223) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 30 | [#224](https://github.com/AnvitDevadiga/class-validator/pull/224) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 378 | [#225](https://github.com/AnvitDevadiga/class-validator/pull/225) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 379 | [#226](https://github.com/AnvitDevadiga/class-validator/pull/226) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 380 | [#227](https://github.com/AnvitDevadiga/class-validator/pull/227) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1075 | [#228](https://github.com/AnvitDevadiga/class-validator/pull/228) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1076 | [#229](https://github.com/AnvitDevadiga/class-validator/pull/229) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1315 | [#230](https://github.com/AnvitDevadiga/class-validator/pull/230) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1316 | [#231](https://github.com/AnvitDevadiga/class-validator/pull/231) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1326 | [#232](https://github.com/AnvitDevadiga/class-validator/pull/232) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1327 | [#233](https://github.com/AnvitDevadiga/class-validator/pull/233) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1437 | [#234](https://github.com/AnvitDevadiga/class-validator/pull/234) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1438 | [#235](https://github.com/AnvitDevadiga/class-validator/pull/235) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2063 | [#236](https://github.com/AnvitDevadiga/class-validator/pull/236) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2075 | [#237](https://github.com/AnvitDevadiga/class-validator/pull/237) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2078 | [#238](https://github.com/AnvitDevadiga/class-validator/pull/238) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2082 | [#239](https://github.com/AnvitDevadiga/class-validator/pull/239) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2083 | [#240](https://github.com/AnvitDevadiga/class-validator/pull/240) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2084 | [#241](https://github.com/AnvitDevadiga/class-validator/pull/241) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2085 | [#242](https://github.com/AnvitDevadiga/class-validator/pull/242) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2086 | [#243](https://github.com/AnvitDevadiga/class-validator/pull/243) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2087 | [#244](https://github.com/AnvitDevadiga/class-validator/pull/244) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2088 | [#245](https://github.com/AnvitDevadiga/class-validator/pull/245) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2089 | [#246](https://github.com/AnvitDevadiga/class-validator/pull/246) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2091 | [#247](https://github.com/AnvitDevadiga/class-validator/pull/247) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2092 | [#248](https://github.com/AnvitDevadiga/class-validator/pull/248) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2093 | [#249](https://github.com/AnvitDevadiga/class-validator/pull/249) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2094 | [#250](https://github.com/AnvitDevadiga/class-validator/pull/250) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2105 | [#251](https://github.com/AnvitDevadiga/class-validator/pull/251) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2106 | [#252](https://github.com/AnvitDevadiga/class-validator/pull/252) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2157 | [#253](https://github.com/AnvitDevadiga/class-validator/pull/253) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2162 | [#254](https://github.com/AnvitDevadiga/class-validator/pull/254) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2163 | [#255](https://github.com/AnvitDevadiga/class-validator/pull/255) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2164 | [#256](https://github.com/AnvitDevadiga/class-validator/pull/256) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2167 | [#257](https://github.com/AnvitDevadiga/class-validator/pull/257) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2168 | [#258](https://github.com/AnvitDevadiga/class-validator/pull/258) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2169 | [#259](https://github.com/AnvitDevadiga/class-validator/pull/259) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2234 | [#260](https://github.com/AnvitDevadiga/class-validator/pull/260) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2235 | [#261](https://github.com/AnvitDevadiga/class-validator/pull/261) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2236 | [#262](https://github.com/AnvitDevadiga/class-validator/pull/262) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2237 | [#263](https://github.com/AnvitDevadiga/class-validator/pull/263) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2278 | [#264](https://github.com/AnvitDevadiga/class-validator/pull/264) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2279 | [#265](https://github.com/AnvitDevadiga/class-validator/pull/265) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2280 | [#266](https://github.com/AnvitDevadiga/class-validator/pull/266) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2281 | [#267](https://github.com/AnvitDevadiga/class-validator/pull/267) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2282 | [#268](https://github.com/AnvitDevadiga/class-validator/pull/268) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2455 | [#269](https://github.com/AnvitDevadiga/class-validator/pull/269) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2456 | [#270](https://github.com/AnvitDevadiga/class-validator/pull/270) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2457 | [#271](https://github.com/AnvitDevadiga/class-validator/pull/271) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2551 | [#272](https://github.com/AnvitDevadiga/class-validator/pull/272) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 618 | [#273](https://github.com/AnvitDevadiga/class-validator/pull/273) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 650 | [#274](https://github.com/AnvitDevadiga/class-validator/pull/274) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 666 | [#275](https://github.com/AnvitDevadiga/class-validator/pull/275) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 814 | [#276](https://github.com/AnvitDevadiga/class-validator/pull/276) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 838 | [#277](https://github.com/AnvitDevadiga/class-validator/pull/277) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 883 | [#278](https://github.com/AnvitDevadiga/class-validator/pull/278) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 913 | [#279](https://github.com/AnvitDevadiga/class-validator/pull/279) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1051 | [#280](https://github.com/AnvitDevadiga/class-validator/pull/280) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1258 | [#281](https://github.com/AnvitDevadiga/class-validator/pull/281) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1368 | [#282](https://github.com/AnvitDevadiga/class-validator/pull/282) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1429 | [#283](https://github.com/AnvitDevadiga/class-validator/pull/283) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1487 | [#284](https://github.com/AnvitDevadiga/class-validator/pull/284) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1490 | [#285](https://github.com/AnvitDevadiga/class-validator/pull/285) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1549 | [#286](https://github.com/AnvitDevadiga/class-validator/pull/286) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1606 | [#287](https://github.com/AnvitDevadiga/class-validator/pull/287) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2427 | [#288](https://github.com/AnvitDevadiga/class-validator/pull/288) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2522 | [#289](https://github.com/AnvitDevadiga/class-validator/pull/289) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1323 | [#290](https://github.com/AnvitDevadiga/class-validator/pull/290) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1977 | [#291](https://github.com/AnvitDevadiga/class-validator/pull/291) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2758 | [#292](https://github.com/AnvitDevadiga/class-validator/pull/292) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2760 | [#293](https://github.com/AnvitDevadiga/class-validator/pull/293) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2762 | [#294](https://github.com/AnvitDevadiga/class-validator/pull/294) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 2764 | [#295](https://github.com/AnvitDevadiga/class-validator/pull/295) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 256 | [#296](https://github.com/AnvitDevadiga/class-validator/pull/296) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 276 | [#297](https://github.com/AnvitDevadiga/class-validator/pull/297) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 296 | [#298](https://github.com/AnvitDevadiga/class-validator/pull/298) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1099 | [#299](https://github.com/AnvitDevadiga/class-validator/pull/299) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1113 | [#300](https://github.com/AnvitDevadiga/class-validator/pull/300) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1127 | [#301](https://github.com/AnvitDevadiga/class-validator/pull/301) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1297 | [#302](https://github.com/AnvitDevadiga/class-validator/pull/302) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |
| 1433 | [#303](https://github.com/AnvitDevadiga/class-validator/pull/303) | merged after SonarQube and the other checks passed | the required check passed and the pull request was merged |

## Gave up

| Mutant | File:line | Mutator | Attempts | What happened |
| --- | --- | --- | --- | --- |
| 150 | src/decorator/array/ArrayUnique.ts:15 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 162 | src/decorator/array/ArrayUnique.ts:30 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 166 | src/decorator/array/ArrayUnique.ts:31 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 167 | src/decorator/array/ArrayUnique.ts:31 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 168 | src/decorator/array/ArrayUnique.ts:31 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 369 | src/decorator/common/Validate.ts:13 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 470 | src/decorator/number/IsDivisibleBy.ts:11 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 520 | src/decorator/number/Max.ts:10 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 521 | src/decorator/number/Max.ts:10 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 522 | src/decorator/number/Max.ts:10 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 544 | src/decorator/number/Min.ts:10 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 545 | src/decorator/number/Min.ts:10 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 546 | src/decorator/number/Min.ts:10 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 549 | src/decorator/number/Min.ts:10 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 749 | src/decorator/string/IsBooleanString.ts:12 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1210 | src/decorator/string/IsJWT.ts:12 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1256 | src/decorator/string/IsMacAddress.ts:29 | BooleanLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1363 | src/decorator/string/IsNumberString.ts:13 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1543 | src/decorator/string/IsTimeZone.ts:12 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1655 | src/decorator/string/Length.ts:28 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 1670 | src/decorator/string/Length.ts:29 | OptionalChaining | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: On line 29 the mutant's `args.constraints` runs only when `isMinLength` is true, which requires `args?.constraints[0]`... |
| 1679 | src/decorator/string/Length.ts:31 | OptionalChaining | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: On line 31, `args?.constraints[1]` is only evaluated after `isMaxLength && args.value...` passes, and `isMaxLength` is... |
| 1704 | src/decorator/string/Matches.ts:40 | OptionalChaining | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: the library's `ValidationExecutor` always passes a `validationArguments` object to the custom validator's `validate`, ... |
| 1861 | src/decorator/typechecker/IsInt.ts:10 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 1873 | src/decorator/typechecker/IsNumber.ts:19 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1895 | src/decorator/typechecker/IsNumber.ts:31 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2021 | src/metadata/MetadataStorage.ts:108 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: in `getTargetValidationMetadatas`, the entries read from `validationMetadatas.get(targetConstructor)` are keyed by the... |
| 2060 | src/metadata/MetadataStorage.ts:126 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: a string `metadata.target` only exists under a string-keyed entry, and the inheritance loop on the line before the fil... |
| 2065 | src/metadata/MetadataStorage.ts:127 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: line 128 already drops any metadata whose target is the same `Function` as `targetConstructor`, since `targetConstruct... |
| 2069 | src/metadata/MetadataStorage.ts:128 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: every metadata collected at line 120 is stored under its own `metadata.target` key, so the removed branch's condition ... |
| 2120 | src/metadata/ValidationMetadata.ts:86 | OptionalChaining | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: The constructor reads `args.type` on line 82 before line 86, so a null or undefined `args` already throws there, and `... |
| 2148 | src/utils/convert-to-array.util.ts:5 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2153 | src/utils/get-global.util.ts:8 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2213 | src/validation/ValidationError.ts:77 | UnaryOperator | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: `Number.isInteger(-x)` equals `Number.isInteger(+x)` for every value, because unary minus only flips the sign of the c... |
| 2298 | src/validation/ValidationExecutor.ts:100 | MethodExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2300 | src/validation/ValidationExecutor.ts:101 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2302 | src/validation/ValidationExecutor.ts:101 | LogicalOperator | 2 | tried and failed: passes on the real code and on the mutant |
| 2305 | src/validation/ValidationExecutor.ts:101 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2328 | src/validation/ValidationExecutor.ts:128 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: `groupedMetadatas` is built by grouping metadata entries, so a key that exists always has at least one entry and `leng... |
| 2331 | src/validation/ValidationExecutor.ts:132 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: when `notAllowedProperties` is empty, both branches inside the `if` (the `forEach` over the forbid-error path and the ... |
| 2333 | src/validation/ValidationExecutor.ts:132 | EqualityOperator | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: when `notAllowedProperties` is empty, both branches (the `forbidNonWhitelisted` loop and the strip loop) iterate over ... |
| 2498 | src/validation/ValidationExecutor.ts:278 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2542 | src/validation/ValidationExecutor.ts:325 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2543 | src/validation/ValidationExecutor.ts:325 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2567 | src/validation/ValidationExecutor.ts:355 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2599 | src/validation/ValidationExecutor.ts:372 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2600 | src/validation/ValidationExecutor.ts:372 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: the mutant only changes line 372 when `metadata.target` is a string (a schema name), but registering any string-keyed ... |
| 2601 | src/validation/ValidationExecutor.ts:372 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 2610 | src/validation/ValidationExecutor.ts:385 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: for non-custom metadata the mutant only adds a lookup with an undefined `constraintCls`, which yields no constraint, a... |
| 2661 | src/validation/ValidationTypes.ts:18 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 2708 | src/validation/ValidationUtils.ts:41 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: when `validationArguments.value` is `undefined`, `typeof` is `'undefined'`, which fails the `['string', 'boolean', 'nu... |
| 2710 | src/validation/ValidationUtils.ts:42 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: `typeof null` is `'object'`, which is not in `['string', 'boolean', 'number']`, so the `value !== null` check never ch... |
| 2726 | src/validation/Validator.ts:76 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2733 | src/validation/Validator.ts:79 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2734 | src/validation/Validator.ts:79 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: with any schema registered, `getTargetValidationMetadatas` throws `TypeError: Right-hand side of 'instanceof' is not a... |
| 2735 | src/validation/Validator.ts:79 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 2742 | src/validation/Validator.ts:100 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2749 | src/validation/Validator.ts:103 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: in `MetadataStorage.getTargetValidationMetadatas`, the only use of `targetSchema` is `metadata.target !== targetSchema... |
| 2750 | src/validation/Validator.ts:103 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: with no schema registered, the mutant's `schema = undefined` produces the same metadata lookup as the original string ... |
| 2751 | src/validation/Validator.ts:103 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 381 | src/decorator/common/Validate.ts:19 | Regex | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: the `name.replace` on line 19 only runs when `name` is falsy, which for a string means `''`, and both regexes return `... |
| 382 | src/decorator/common/Validate.ts:19 | Regex | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: line 19 runs only when the class name is empty, and `''.replace(...)` returns `''` for both the original `[A-Z]+` and ... |
| 383 | src/decorator/common/Validate.ts:19 | Regex | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: line 19 only runs when `name` is already falsy (`''`, `undefined`, `null`), so the mutated regex is never applied to a... |
| 386 | src/decorator/common/Validate.ts:19 | MethodExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: line 19 only runs when `target.name` is empty, so `name.replace` sees `''` (or throws on `undefined`), the regex callb... |
| 387 | src/decorator/common/Validate.ts:19 | Regex | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: on line 19 the `replace` only runs when `name` is already empty (the `if (!name)` branch), and `''.replace(/^_/, '')` ... |
| 1077 | src/decorator/string/IsISIN.ts:12 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 1078 | src/decorator/string/IsISIN.ts:12 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1079 | src/decorator/string/IsISIN.ts:12 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 1317 | src/decorator/string/IsMobilePhone.ts:25 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 1318 | src/decorator/string/IsMobilePhone.ts:25 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1319 | src/decorator/string/IsMobilePhone.ts:25 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 1439 | src/decorator/string/IsPort.ts:11 | LogicalOperator | 2 | tried and failed: no tests ran on the mutant |
| 1440 | src/decorator/string/IsPort.ts:11 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 1441 | src/decorator/string/IsPort.ts:11 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 2025 | src/metadata/MetadataStorage.ts:108 | ConditionalExpression | 2 | claimed by the model, not verified: Tirion says this mutant is equivalent: the mutated condition only differs from the original when a metadata entry sits under the requested constructor's buck... |
| 2026 | src/metadata/MetadataStorage.ts:108 | EqualityOperator | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: once any schema is registered, the loop at `MetadataStorage.ts:120` throws a TypeError on every lookup, so the `target... |
| 2027 | src/metadata/MetadataStorage.ts:108 | BooleanLiteral | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: `addValidationMetadata` always stores each entry under `metadata.target`, so every entry in `validationMetadatas.get(t... |
| 2067 | src/metadata/MetadataStorage.ts:127 | BooleanLiteral | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: line 127 can only fire when a stored metadata's `target` equals `targetConstructor`, but `addValidationMetadata` keys ... |
| 2072 | src/metadata/MetadataStorage.ts:129 | BooleanLiteral | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: line 129 is unreachable through the public API, because `addValidationMetadata` keys each entry by `metadata.target`, ... |
| 2158 | src/utils/get-global.util.ts:12 | ConditionalExpression | 2 | tried and failed: no tests ran on the mutant |
| 2159 | src/utils/get-global.util.ts:12 | EqualityOperator | 2 | tried and failed: no tests ran on the mutant |
| 2545 | src/validation/ValidationExecutor.ts:326 | BooleanLiteral | 2 | tried and failed: passes on the real code and on the mutant |
| 2546 | src/validation/ValidationExecutor.ts:326 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2547 | src/validation/ValidationExecutor.ts:326 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2549 | src/validation/ValidationExecutor.ts:329 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2550 | src/validation/ValidationExecutor.ts:329 | ConditionalExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2571 | src/validation/ValidationExecutor.ts:355 | ConditionalExpression | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: on the original code, a `ValidatePromise()` property with a plain or Promise-wrapped nested object produced zero neste... |
| 2572 | src/validation/ValidationExecutor.ts:355 | EqualityOperator | 2 | tried and failed: passes on the real code and on the mutant |
| 0 | src/container.ts:21 | ArrayDeclaration | 2 | tried and failed: no tests ran on the mutant |
| 1987 | src/metadata/MetadataStorage.ts:66 | ArrayDeclaration | 2 | tried and failed: no tests ran on the mutant |
| 2111 | src/metadata/MetadataStorage.ts:155 | ArrayDeclaration | 2 | tried and failed: no tests ran on the mutant |
| 2227 | src/validation/ValidationExecutor.ts:20 | ArrayDeclaration | 2 | tried and failed: no tests ran on the mutant |
| 2428 | src/validation/ValidationExecutor.ts:216 | CallExpression | 2 | tried and failed: passes on the real code and on the mutant |
| 2595 | src/validation/ValidationExecutor.ts:369 | ArrayDeclaration | 2 | tried and failed: no tests ran on the mutant |
| 1082 | src/decorator/string/IsISIN.ts:21 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1083 | src/decorator/string/IsISIN.ts:23 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1322 | src/decorator/string/IsMobilePhone.ts:46 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1324 | src/decorator/string/IsMobilePhone.ts:49 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1444 | src/decorator/string/IsPort.ts:19 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1445 | src/decorator/string/IsPort.ts:21 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 2757 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:11 | ArrayDeclaration | 2 | tried and failed: no tests ran on the mutant |
| 2763 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:20 | ObjectLiteral | 2 | tried and failed: no tests ran on the mutant |
| 1546 | src/decorator/string/IsTimeZone.ts:12 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1876 | src/decorator/typechecker/IsNumber.ts:19 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1959 | src/metadata/MetadataStorage.ts:18 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 2156 | src/utils/get-global.util.ts:8 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 384 | src/decorator/common/Validate.ts:19 | ArrowFunction | 1 | claimed by the model, not verified: Tirion says this mutant is equivalent: Line 19 only runs when `name` is falsy, which for a `Function`'s `name` means `''` (or a non-string that throws on `.r... |
| 1074 | src/decorator/string/IsISIN.ts:11 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1081 | src/decorator/string/IsISIN.ts:19 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1314 | src/decorator/string/IsMobilePhone.ts:24 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1321 | src/decorator/string/IsMobilePhone.ts:44 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1436 | src/decorator/string/IsPort.ts:10 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 1443 | src/decorator/string/IsPort.ts:17 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 2161 | src/utils/get-global.util.ts:12 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 2756 | src/validation-schema/ValidationSchemaToMetadataTransformer.ts:10 | BlockStatement | 2 | tried and failed: no tests ran on the mutant |
| 2544 | src/validation/ValidationExecutor.ts:325 | BlockStatement | 2 | tried and failed: passes on the real code and on the mutant |
| 2573 | src/validation/ValidationExecutor.ts:355 | BlockStatement | 2 | tried and failed: passes on the real code and on the mutant |
| 169 | src/decorator/array/ArrayUnique.ts:31 | StringLiteral | 2 | tried and failed: no tests ran on the mutant |

## What went wrong

- 103 mutants needed more than one attempt.
- Ledger verdicts other than proven: 55 not_killing, 92 inconclusive.
- 1 pull request blocked by a check and left open.

## Cost

- Tokens: 58288365 in, 1421261 out.
- Steps: 0 replayed, 1172 fresh.
- Mutants settled per hour: 60.3.

## Record integrity

- Ledger length: 512.
- Head hash: da0c44e2afd9dae25695a80ee48b70f938464835111a0ecab61ea0a6aaf9c6c2.
- Verify: ok.

Compare this head hash with the one printed at the end of the run.

## Limits

A proven test catches only the planted bug it was judged against. Claimed equivalent bugs are the model's claim and nobody checked them. Mutants not reached were not tried.

