INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'metadata/batchediting/accesslevel', 'Editor', 0, 12020, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'metadata/batchediting/accesslevel');

-- DROP the following custom views first:
-- custom.abstractfirst120chars, custom.duplicatetitles, custom.invaliduuids, custom.titleabstractlength, custom.brokenlinks, custom.records_date_updated
DROP VIEW IF EXISTS custom.abstractfirst120chars;
DROP VIEW IF EXISTS custom.duplicatetitles;
DROP VIEW IF EXISTS custom.invaliduuids;
DROP VIEW IF EXISTS custom.titleabstractlength;
DROP VIEW IF EXISTS custom.brokenlinks;
DROP VIEW IF EXISTS custom.records_date_updated;

ALTER TABLE groups ALTER COLUMN name TYPE varchar(255);

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'metadata/pdfReport/headerLogoFileName', '', 0, 12508, 'y' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'metadata/pdfReport/headerLogoFileName');

-- recreate the dropped custom views

CREATE OR REPLACE VIEW custom.abstractfirst120chars
 AS
 SELECT c.uuid,
    c.title,
    "left"(c.abstract, 120) AS abstractfirst120chars,
    groups.name AS owner
   FROM custom.structureddata c
     JOIN metadata ON c.id = metadata.id
     JOIN groups ON metadata.groupowner = groups.id;

ALTER TABLE custom.abstractfirst120chars
    OWNER TO geonetwork;

GRANT MAINTAIN ON TABLE custom.abstractfirst120chars TO geonetwork;

GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.abstractfirst120chars TO geonetwork WITH GRANT OPTION;
GRANT SELECT ON TABLE custom.abstractfirst120chars TO geonetwork_ro;
GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.abstractfirst120chars TO postgres;

CREATE OR REPLACE VIEW custom.duplicatetitles
 AS
 SELECT foo.title,
    m.uuid,
    groups.name AS owner
   FROM custom.all_records m
     JOIN metadata ON m.id = metadata.id
     JOIN groups ON metadata.groupowner = groups.id
     JOIN ( SELECT c.title
           FROM custom.all_records c
          WHERE c.title <> '""'::text
          GROUP BY c.title
         HAVING count(c.title) > 1) foo ON foo.title = m.title
  ORDER BY foo.title;

ALTER TABLE custom.duplicatetitles
    OWNER TO geonetwork;

GRANT MAINTAIN ON TABLE custom.duplicatetitles TO geonetwork;

GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.duplicatetitles TO geonetwork WITH GRANT OPTION;
GRANT SELECT ON TABLE custom.duplicatetitles TO geonetwork_ro;
GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.duplicatetitles TO postgres;


CREATE OR REPLACE VIEW custom.invaliduuids
 AS
 SELECT DISTINCT foo.uuid,
    g.name
   FROM ( SELECT metadata.uuid,
            metadata.groupowner,
            unnest(regexp_matches(metadata.uuid::text, '[^-_a-zA-Z1-9]'::text, 'g'::text)) AS specialcharacter_score
           FROM metadata) foo
     JOIN groups g ON foo.groupowner = g.id
  WHERE foo.specialcharacter_score <> '0'::text
  ORDER BY g.name;

ALTER TABLE custom.invaliduuids
    OWNER TO geonetwork;

GRANT MAINTAIN ON TABLE custom.invaliduuids TO geonetwork;

GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.invaliduuids TO geonetwork WITH GRANT OPTION;
GRANT SELECT ON TABLE custom.invaliduuids TO geonetwork_ro;
GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.invaliduuids TO postgres;

CREATE OR REPLACE VIEW custom.titleabstractlength
 AS
 SELECT c.uuid,
    c.title,
    char_length(c.title) AS titlelength,
    char_length(c.abstract) AS abstractlength,
    groups.name AS owner
   FROM custom.structureddata c
     JOIN metadata ON c.id = metadata.id
     JOIN groups ON metadata.groupowner = groups.id
  WHERE char_length(c.abstract) < 100 OR char_length(c.title) > 50;

ALTER TABLE custom.titleabstractlength
    OWNER TO geonetwork;

GRANT MAINTAIN ON TABLE custom.titleabstractlength TO geonetwork;

GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.titleabstractlength TO geonetwork WITH GRANT OPTION;
GRANT SELECT ON TABLE custom.titleabstractlength TO geonetwork_ro;
GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.titleabstractlength TO postgres;

CREATE OR REPLACE VIEW custom.brokenlinks
 AS
 SELECT s.statusvalue,
    l.url,
    m.metadatauuid,
    groups.name AS owner
   FROM linkstatus s
     JOIN links l ON s.link = l.id
     JOIN metadatalink m ON m.linkid = l.id
     JOIN metadata ON m.metadatauuid::text = metadata.uuid::text
     JOIN groups ON metadata.groupowner = groups.id
  WHERE s.failing = 'y'::bpchar
  ORDER BY groups.name;

ALTER TABLE custom.brokenlinks
    OWNER TO geonetwork;

GRANT MAINTAIN ON TABLE custom.brokenlinks TO geonetwork;

GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.brokenlinks TO geonetwork WITH GRANT OPTION;
GRANT SELECT ON TABLE custom.brokenlinks TO geonetwork_ro;
GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.brokenlinks TO postgres;

CREATE OR REPLACE VIEW custom.records_date_updated
 AS
 SELECT metadata_xml.id,
    metadata_xml.changedate,
    ('"'::text || array_to_string(xpath('(/gmd:MD_Metadata/gmd:identificationInfo/gmd:MD_DataIdentification/gmd:pointOfContact[gmd:CI_ResponsibleParty/gmd:role/gmd:CI_RoleCode="custodian"]/gmd:CI_ResponsibleParty/gmd:individualName/gco:CharacterString/text())[1]'::text, metadata_xml.data_xml, '{{gco,http://www.isotc211.org/2005/gco},{gmd,http://www.isotc211.org/2005/gmd}}'::text[]), '-'::text)) || '"'::text AS custodian,
    ('"'::text || array_to_string(xpath('/gmd:MD_Metadata/gmd:identificationInfo/gmd:MD_DataIdentification/gmd:citation/gmd:CI_Citation/gmd:title/gco:CharacterString/text()'::text, metadata_xml.data_xml, '{{gco,http://www.isotc211.org/2005/gco},{gmd,http://www.isotc211.org/2005/gmd}}'::text[]), '-'::text)) || '"'::text AS title,
    groups.name AS organisation
   FROM custom.metadata_xml
     LEFT JOIN groups ON metadata_xml.groupowner = groups.id
  WHERE to_date(metadata_xml.changedate::text, 'YYYY-MM-DD'::text) < ('now'::text::date - '3 mons'::interval);

ALTER TABLE custom.records_date_updated
    OWNER TO geonetwork;

GRANT MAINTAIN ON TABLE custom.records_date_updated TO geonetwork;

GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.records_date_updated TO geonetwork WITH GRANT OPTION;
GRANT SELECT ON TABLE custom.records_date_updated TO geonetwork_ro;
GRANT TRUNCATE, INSERT, DELETE, SELECT, TRIGGER, UPDATE, REFERENCES ON TABLE custom.records_date_updated TO postgres;


-- continue migration to 4.4.12

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct'region/getmap/useGeodesicExtents', 'false', 2, 9591, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'region/getmap/useGeodesicExtents');

DELETE FROM Settings WHERE name = 'system/index/indexingTimeRecordLink';

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct'system/documentation/url', 'https://docs.geonetwork-opensource.org/{{version}}/{{lang}}', 0, 570, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/documentation/url');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct'system/userFeedback/metadata/enable', 'false', 2, 1913, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/userFeedback/metadata/enable');

UPDATE settings SET name='metadata/history/enabled' WHERE name='system/metadata/history/enabled';
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'metadata/history/accesslevel', 'Editor', 0, 12021, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'metadata/history/accesslevel');

UPDATE Metadata SET data = replace(data, 'http://standards.iso.org/iso/19115/-3/srv/2.1', 'http://standards.iso.org/iso/19115/-3/srv/2.0') WHERE data LIKE '%http://standards.iso.org/iso/19115/-3/srv/2.1%' AND schemaId = 'iso19115-3.2018';

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/translation/provider', '', 0, 7301, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/translation/provider');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/translation/serviceUrl', '', 0, 7302, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/translation/serviceUrl');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/translation/apiKey', '', 0, 7303, 'y' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/translation/apiKey');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/feedback/languages', '', 0, 646, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/feedback/languages');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/feedback/translationFollowsText', '', 0, 647, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/feedback/translationFollowsText');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/userSelfRegistration/domainsAllowed', '', 0, 1911, 'y' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/userSelfRegistration/domainsAllowed');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/banner/enable', 'false', 2, 1920, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/banner/enable');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/auditable/enable', 'false', 2, 12010, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/auditable/enable');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'metadata/delete/backupOptions', 'UseAPIParameter', 0, 12012, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'metadata/delete/backupOptions');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/publication/doi/doimailnotification', 'false', 2, 100192, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/publication/doi/doimailnotification');

-- Migration to 4.4.5 only removed the old DOI settings, when the DOI server was defined.
-- Related to https://github.com/geonetwork/core-geonetwork/pull/8098
DELETE FROM Settings WHERE name LIKE 'system/publication/doi%' and name != 'system/publication/doi/doienabled';

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/metadatacreate/publishForGroupEditors', 'false', 2, 9101, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/metadatacreate/publishForGroupEditors');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/metadatacreate/copyAttachments', 'true', 2, 9102, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/metadatacreate/copyAttachments');
INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/metadatacreate/skipMetadataCreationPage', 'false', 2, 9103, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/metadatacreate/skipMetadataCreationPage');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/metadata/edit/supportedFileMimetypes', 'image/png|image/gif|image/jpeg|text/plain|application/xml|application/pdf', 0, 9107, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/metadata/edit/supportedFileMimetypes');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'metadata/zipExport/attachmentsSizeLimit', NULL, 1, 12700, 'n' from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'metadata/zipExport/attachmentsSizeLimit');

ALTER TABLE groups ADD COLUMN type character varying(255) COLLATE pg_catalog."default";
UPDATE groups SET type='RecordPrivilege' WHERE id<2 AND type IS NULL;
UPDATE groups SET type='Workspace' WHERE id>=2 AND type IS NULL;

UPDATE settings_ui
SET configuration = replace(
  configuration,
  '"gn-recordview-manage-menu"',
  '"gn-recordview-manage-menu","gn-recordview-download-menu"'
                    )
WHERE configuration LIKE '%"gn-recordview-manage-menu"%'
  AND configuration NOT LIKE '%"gn-recordview-download-menu"%';

  INSERT INTO Settings (name, value, datatype, position, internal) VALUES ('system/csw/getRecordsIgnoreMetadataNotSupported', 'true', 2, 1321, 'y');

INSERT INTO Settings (name, value, datatype, position, internal) SELECT distinct 'system/oai/enable', 'true', 2, 7000, 'n'  from settings WHERE NOT EXISTS (SELECT name FROM Settings WHERE name = 'system/oai/enable');

UPDATE Settings SET value='4.4.12' WHERE name='system/platform/version';
UPDATE Settings SET value='0' WHERE name='system/platform/subVersion';

DROP SEQUENCE IF EXISTS files_id_seq;
DROP TABLE IF EXISTS files;