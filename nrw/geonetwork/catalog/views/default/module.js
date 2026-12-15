/*
 * Copyright (C) 2001-2016 Food and Agriculture Organization of the
 * United Nations (FAO-UN), United Nations World Food Programme (WFP)
 * and United Nations Environment Programme (UNEP)
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or (at
 * your option) any later version.
 *
 * This program is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 51 Franklin St, Fifth Floor, Boston, MA 02110-1301, USA
 *
 * Contact: Jeroen Ticheler - FAO - Viale delle Terme di Caracalla 2,
 * Rome - Italy. email: geonetwork@osgeo.org
 */

(function () {
  goog.provide("gn_search_default");

  goog.require("cookie_warning");
  goog.require("gn_mdactions_directive");
  goog.require("gn_related_directive");
  goog.require("gn_search");
  goog.require("gn_search_default_config");
  goog.require("gn_search_default_directive");

  var module = angular.module("gn_search_default", [
    "gn_search",
    "gn_search_default_config",
    "gn_search_default_directive",
    "gn_related_directive",
    "cookie_warning",
    "gn_mdactions_directive"
  ]);

  // Added for NRW: Override gnsScrollController for GeoNetwork 4.4 accessibility
  // Replaces removed jQuery UI :focusable selector with native DOM queries,
  // provides fallbacks where id="main-content" is no longer overridden in templates,
  // and ensures keyboard focus moves to the search bar or results toolbar on Enter.
  module.controller("gnsScrollController", [
    "$scope",
    function ($scope) {
      var FOCUSABLE_SELECTOR =
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

      $scope.gotoAnchor = function (anchor) {
        var container = document.getElementById(anchor);

        // Fallback for stock 4.4 templates where id="main-content" is not mounted
        if (!container && anchor === "main-content") {
          container =
            document.querySelector('[data-ng-search-form]') ||
            document.querySelector('.gn-main-wrapper') ||
            document.querySelector('[ng-view], [data-ng-view]');
        }

        if (!container) {
          return;
        }

        container.scrollIntoView({ behavior: "auto", block: "start" });

        setTimeout(function () {
          // On the Search page, "Skip and go to the content" puts the search bar in focus
          if (anchor === "main-content" && window.location.hash.indexOf("#/search") === 0) {
            var searchInput = container.querySelector(
              '#gn-any-field, .gn-search-form input[type="text"], input[type="search"], input[type="text"]'
            );
            if (searchInput && searchInput.offsetParent !== null) {
              searchInput.focus();
              return;
            }
          }

          // Focus the first visible focusable element inside the container
          // (e.g., first focusable item on Home, or the results navigation/pagination bar in #search-results)
          var focusables = container.querySelectorAll(FOCUSABLE_SELECTOR);
          for (var i = 0; i < focusables.length; i++) {
            if (focusables[i].offsetParent !== null) {
              focusables[i].focus();
              return;
            }
          }

          container.setAttribute("tabindex", "-1");
          container.focus();
        }, 500);
      };
    }
  ]);

  module.controller("gnsHomeSearchController", [
    "$scope",
    "gnSearchSettings",
    function ($scope, gnSearchSettings) {
      $scope.searchObj = {
        permalink: false,
        internal: true,
        filters: gnSearchSettings.filters,
        configId: "home",
        params: {}
      };
    }
  ]);

  module.controller("gnsSearchTopEntriesController", [
    "$scope",
    "gnRelatedResources",
    function ($scope, gnRelatedResources) {
      $scope.resultTemplate = {
        tplUrl:
          "../../catalog/components/" +
          "search/resultsview/partials/viewtemplates/grid4maps.html"
      };
      $scope.searchObj = {
        permalink: false,
        internal: true,
        filters: [
          {
            query_string: {
              query: '+resourceType:"map-interactive"'
            }
          }
        ],
        configId: "recordWithLink",
        params: {
          isTemplate: "n",
          sortBy: "changeDate",
          sortOrder: "desc",
          from: 1,
          to: 30
        }
      };

      $scope.loadMap = function (map, md) {
        gnRelatedResources.getAction("MAP")(map, md);
      };
    }
  ]);

  module.config([
    "$LOCALES",
    function ($LOCALES) {
      $LOCALES.push("/../api/i18n/packages/search");
    }
  ]);

  module.controller("gnsDefault", [
    "$scope",
    "$location",
    "$filter",
    "suggestService",
    "$http",
    "$translate",
    "gnUtilityService",
    "gnSearchSettings",
    "gnViewerSettings",
    "gnMap",
    "gnMdView",
    "gnMdViewObj",
    "gnWmsQueue",
    "gnSearchLocation",
    "gnOwsContextService",
    "hotkeys",
    "gnGlobalSettings",
    "gnESClient",
    "gnESFacet",
    "gnFacetSorter",
    "gnExternalViewer",
    "gnUrlUtils",
    "gnWebAnalyticsService",
    "gnAlertService",
    function (
      $scope,
      $location,
      $filter,
      suggestService,
      $http,
      $translate,
      gnUtilityService,
      gnSearchSettings,
      gnViewerSettings,
      gnMap,
      gnMdView,
      mdView,
      gnWmsQueue,
      gnSearchLocation,
      gnOwsContextService,
      hotkeys,
      gnGlobalSettings,
      gnESClient,
      gnESFacet,
      gnFacetSorter,
      gnExternalViewer,
      gnUrlUtils,
      gnWebAnalyticsService,
      gnAlertService
    ) {
      var viewerMap = gnSearchSettings.viewerMap;
      var searchMap = gnSearchSettings.searchMap;

      $scope.modelOptions = angular.copy(gnGlobalSettings.modelOptions);
      $scope.modelOptionsForm = angular.copy(gnGlobalSettings.modelOptions);
      $scope.showMosaic = gnGlobalSettings.gnCfg.mods.home.showMosaic;
      // Empty query falls back to the default (exclude obsolete records)
      $scope.mosaicQuery =
        gnGlobalSettings.gnCfg.mods.home.mosaicQuery || "-cl_status.key:obsolete";
      $scope.mosaicRecords = gnGlobalSettings.gnCfg.mods.home.mosaicRecords;
      $scope.mosaicLayout = gnGlobalSettings.gnCfg.mods.home.mosaicLayout;
      $scope.isFilterTagsDisplayedInSearch =
        gnGlobalSettings.gnCfg.mods.search.isFilterTagsDisplayedInSearch;
      $scope.searchMapPlacement = gnGlobalSettings.gnCfg.mods.search.searchMapPlacement;
      $scope.showStatusFooterFor = gnGlobalSettings.gnCfg.mods.search.showStatusFooterFor;
      $scope.showBatchDropdown = gnGlobalSettings.gnCfg.mods.search.showBatchDropdown;
      $scope.exactMatchToggle = gnGlobalSettings.gnCfg.mods.search.exactMatchToggle;
      $scope.exactTitleToggle = gnGlobalSettings.gnCfg.mods.search.exactTitleToggle;
      $scope.searchOptions = gnGlobalSettings.gnCfg.mods.search.searchOptions;
      $scope.gnWmsQueue = gnWmsQueue;
      $scope.$location = $location;
      $scope.activeTab = "/home";
      $scope.formatter = gnGlobalSettings.gnCfg.mods.search.formatter;
      $scope.listOfResultTemplate = gnGlobalSettings.gnCfg.mods.search.resultViewTpls;
      $scope.resultTemplate = gnGlobalSettings.getDefaultResultTemplate();
      $scope.advandedSearchTemplate = gnSearchSettings.advancedSearchTemplate;
      $scope.facetsSummaryType = gnSearchSettings.facetsSummaryType;
      $scope.facetConfig = gnSearchSettings.facetConfig;
      $scope.facetTabField = gnSearchSettings.facetTabField;
      $scope.location = gnSearchLocation;
      $scope.fluidLayout = gnGlobalSettings.gnCfg.mods.home.fluidLayout;
      $scope.showMaps = gnGlobalSettings.gnCfg.mods.home.showMaps;
      $scope.welcomeMessageKey = gnGlobalSettings.isDefaultNode
        ? "home-welcome-message"
        : "home-welcome-message-" + gnGlobalSettings.nodeId;
      $scope.showWelcomeMessage = false;
      if (gnGlobalSettings.gnCfg.mods.home.showWelcomeMessage) {
        // Only display the message if translated in the current language
        $translate($scope.welcomeMessageKey).then(function (message) {
          $scope.welcomeMessage = message;
          $scope.showWelcomeMessage =
            message.trim() !== "" && message !== $scope.welcomeMessageKey;
        }, angular.noop);
      }
      $scope.fluidEditorLayout = gnGlobalSettings.gnCfg.mods.editor.fluidEditorLayout;
      $scope.fluidHeaderLayout = gnGlobalSettings.gnCfg.mods.header.fluidHeaderLayout;
      $scope.showGNName = gnGlobalSettings.gnCfg.mods.header.showGNName;

      $scope.facetSorter = gnFacetSorter.sortByTranslation;

      $scope.addToMapLayerNameUrlParam =
        gnGlobalSettings.gnCfg.mods.search.addWMSLayersToMap.urlLayerParam;

      $scope.sortKeywordsAlphabetically =
        gnGlobalSettings.gnCfg.mods.recordview.sortKeywordsAlphabetically;

      $scope.toggleMap = function () {
        $(".gn-search-map").toggleClass("gn-map-open");
        $("button.gn-minimap-toggle > i").toggleClass(
          "fa-angle-double-left fa-angle-double-right"
        );

        setTimeout(function () {
          searchMap.updateSize();
        }, 0);
      };

      if (gnGlobalSettings.gnCfg.mods.global.hotkeys) {
        hotkeys
          .bindTo($scope)
          .add({
            combo: "h",
            description: $translate.instant("hotkeyHome"),
            callback: function (event) {
              $location.path("/home");
            }
          })
          .add({
            combo: "t",
            description: $translate.instant("hotkeyFocusToSearch"),
            callback: function (event) {
              event.preventDefault();
              var anyField = $("#gn-any-field");
              if (anyField) {
                gnUtilityService.scrollTo();
                $location.path("/search");
                anyField.focus();
              }
            }
          });
          // removed for NRW because the map page is disabled
          // .add({
          //   combo: "m",
          //   description: $translate.instant("hotkeyMap"),
          //   callback: function (event) {
          //     $location.path("/map");
          //   }
          // });
      }

      // TODO: Previous record should be stored on the client side
      $scope.mdView = mdView;
      gnMdView.initMdView();

      $scope.goToSearch = function (any) {
        if (gnGlobalSettings.gnCfg.mods.search.appUrl.indexOf("http") === 0) {
          location.replace(
            $filter("setUrlPlaceholder")(gnGlobalSettings.gnCfg.mods.search.appUrl) +
              "?any=" +
              any
          );
        } else {
          $location.path("/search").search({ any: any });
        }
      };
      $scope.canEdit = function (record) {
        // TODO: take catalog config for harvested records
        // TODOES: this property does not exist yet; makes sure it is
        // replaced by a correct one eventually
        if (record && record.edit == "true") {
          return true;
        }
        return false;
      };

      $scope.buildOverviewUrl = function (md) {
        if (md.overview) {
          return md.overview[0].url;
        } else if (md.resourceType && md.resourceType[0] === "feature") {
          // Build a getmap request on the feature
          var t = decodeURIComponent(md.featureTypeId).split("#");

          var getMapRequest =
            t[0].replace(/SERVICE=WFS/i, "") +
            (t[0].indexOf("?" !== -1) ? "&" : "?") +
            "SERVICE=WMS&VERSION=1.1.0&REQUEST=GetMap&FORMAT=image/png&LAYERS=" +
            t[1] +
            "&CRS=EPSG:4326&BBOX=" +
            md.bbox_xmin +
            "," +
            md.bbox_ymin +
            "," +
            md.bbox_xmax +
            "," +
            md.bbox_ymax +
            "&WIDTH=100&HEIGHT=100";

          return getMapRequest;
        } else {
          return "../../catalog/views/default/images/no-thumbnail.png";
        }
      };

      $scope.closeRecord = function () {
        gnMdView.removeLocationUuid();
      };
      $scope.nextPage = function () {
        $scope.$broadcast("nextPage");
      };
      $scope.previousPage = function () {
        $scope.$broadcast("previousPage");
      };

      /**
       * Toggle the list types on the homepage
       * @param  {String} type Type of list selected
       */
      $scope.toggleListType = function (type) {
        $scope.type = type;
      };
      $scope.getActiveInfoTab = function () {
        for (var i = 0; i < $scope.gnCfg.mods.home.info.length; i++) {
          var info = $scope.gnCfg.mods.home.info[i];
          if (info.active) {
            return info;
          }
        }
      };

      $scope.$on("layerAddedFromContext", function (e, l) {
        var md = l.get("md");
        if (md) {
          var linkGroup = md.getLinkGroup(l);
          gnMap.feedLayerWithRelated(l, linkGroup);
        }
      });

      $scope.resultviewFns = {
        addMdLayerToMap: function (link, md) {
          // This is probably only a service
          // Open the add service layer tab
          var config = gnMap.buildAddToMapConfig(link, md);
          if (!config) {
            return;
          }

          gnWebAnalyticsService.trackLink(config.url, link.protocol);

          $location.path("map").search({
            add: encodeURIComponent(angular.toJson([config]))
          });
        },
        addMdWFSLayerToMap: function (link, md) {
          var url = $filter("gnLocalized")(link.url) || link.url;
          gnWebAnalyticsService.trackLink(url, link.protocol);

          var isServiceLink =
            gnSearchSettings.mapProtocols.services.indexOf(link.protocol) > -1;

          var isGetFeatureLink = url.toLowerCase().indexOf("request=getfeature") > -1;

          var featureName;
          if (isGetFeatureLink) {
            var name = "typename";
            var regex = new RegExp("[\\?&]" + name + "=([^&#]*)");
            var results = regex.exec(url);

            if (results) {
              featureName = decodeURIComponent(results[1].replace(/\+/g, " "));
            }
          } else {
            featureName = $filter("gnLocalized")(link.title) || link.name;
          }

          // if an external viewer is defined, use it here
          if (gnExternalViewer.isEnabled()) {
            gnExternalViewer.viewService(
              {
                id: md ? md.id : null,
                uuid: md ? md.uuid : null
              },
              {
                type: "wfs",
                url: url,
                name: featureName
              }
            );
            return;
          }
          if (featureName && (!isServiceLink || isGetFeatureLink)) {
            gnMap.addWfsFromScratch(
              gnSearchSettings.viewerMap,
              url,
              featureName,
              false,
              md
            );
          } else {
            gnMap.addOwsServiceToMap(url, "WFS");
          }
          gnSearchLocation.setMap();
        },
        addAllMdLayersToMap: function (layers, md) {
          var config = layers
            .map(function (layer) {
              return gnMap.buildAddToMapConfig(layer, md);
            })
            .filter(function (config) {
              return !!config;
            });
          if (config.length === 0) {
            return;
          }

          config.forEach(function (c) {
            gnWebAnalyticsService.trackLink(c.url, c.type);
          });

          $location.path("map").search({
            add: encodeURIComponent(angular.toJson(config))
          });
        },
        loadMap: function (map, md) {
          gnOwsContextService.loadContextFromUrl(map.url, viewerMap);
        }
      };

      // Share map loading functions
      gnViewerSettings.resultviewFns = $scope.resultviewFns;

      // Manage route at start and on $location change
      // depending on configuration
      if (!$location.path()) {
        var m = gnGlobalSettings.gnCfg.mods;
        $location.path(
          m.home.enabled
            ? "/home"
            : m.search.enabled
            ? "/search"
            : m.map.enabled
            ? "/map"
            : "home"
        );
      }
      var setActiveTab = function () {
        $scope.activeTab = $location.path().match(/^(\/[a-zA-Z0-9]*)($|\/.*)/)[1];
      };

      setActiveTab();
      $scope.$on("$locationChangeSuccess", setActiveTab);

      $scope.$on("$locationChangeSuccess", function (event, next, current) {
        if (
          gnSearchLocation.isSearch() &&
          (!angular.isArray(searchMap.getSize()) || searchMap.getSize()[0] < 0)
        ) {
          setTimeout(function () {
            searchMap.updateSize();
          }, 0);
        }

        // Changing from the map to search pages, hide alerts
        var currentUrlHash =
          current.indexOf("#") > -1 ? current.slice(current.indexOf("#") + 1) : "";
        if (gnSearchLocation.isMap(currentUrlHash)) {
          setTimeout(function () {
            gnAlertService.closeAlerts();
          }, 0);
        }
      });

      var sortConfig = gnSearchSettings.sortBy.split("#");
      angular.extend($scope.searchObj, {
        advancedMode: false,
        from: 1,
        to: 20,
        selectionBucket: "s101",
        viewerMap: viewerMap,
        searchMap: searchMap,
        mapfieldOption: {
          relations: ["within"],
          autoTriggerSearch: true
        },
        hitsperpageValues: gnSearchSettings.hitsperpageValues,
        filters: gnSearchSettings.filters,
        defaultParams: {
          isTemplate: "n",
          resourceTemporalDateRange: {
            range: {
              resourceTemporalDateRange: {
                gte: null,
                lte: null,
                relation: "intersects"
              }
            }
          },
          sortBy: sortConfig[0] || "relevance",
          sortOrder: sortConfig[1] || ""
        },
        params: {
          isTemplate: "n",
          resourceTemporalDateRange: {
            range: {
              resourceTemporalDateRange: {
                gte: null,
                lte: null,
                relation: "intersects"
              }
            }
          },
          sortBy: sortConfig[0] || "relevance",
          sortOrder: sortConfig[1] || ""
        },
        sortbyValues: gnSearchSettings.sortbyValues
      });
    }
  ]);

  // Added for NRW: Restore ARIA role, label, and responsive dropdown attributes
  // on record-view toolbar dropdowns (Manage, Download, Display mode) in GeoNetwork 4.4
  module.directive("btnToolbar", [
    function () {
      return {
        restrict: "C",
        link: function (scope, element) {
          var applyToolbarA11y = function () {
            // Ensure outer 4.4 nav wrapper <li> items have valid ARIA roles
            element.find("ul.gn-menu-xs > li").attr("role", "presentation");

            // Set presentation on dropdown <li> items and menuitem + aria-label on links
            element.find("ul.dropdown-menu li").attr("role", "presentation");
            element.find("ul.dropdown-menu li > a").each(function () {
              var link = angular.element(this);
              link.attr("role", "menuitem");
              if (!link.attr("aria-label")) {
                link.attr("aria-label", link.text().trim());
              }
            });

            // Hide decorative icons (span.fa only, avoiding checkbox inputs) & mark text spans
            element.find("ul.dropdown-menu span.fa").attr("aria-hidden", "true");
            element
              .find('[gn-download-record-menu] ul.dropdown-menu li > a > span:not(.fa)')
              .attr("role", "presentation");
          };

          // Run immediately
          applyToolbarA11y();

          // Re-run whenever async recordviewMenu / formatterList items render
          var observer = new MutationObserver(function () {
            applyToolbarA11y();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Restore accessibility attributes on footer elements (including async static pages)
  module.directive("gnBottomBar", [
    function () {
      return {
        restrict: "C",
        link: function (scope, element) {
          var applyFooterA11y = function () {
            element.find("li[data-ng-repeat-start], li[data-ng-repeat-end]").attr("aria-hidden", "true");
            element.find("li[gn-static-page-menu]").attr("role", "presentation");
            element.find(".fa, .fa-brands").attr("aria-hidden", "true");
            element.find("ul.nav").attr("role", "presentation");
            element.find("a").attr("role", "link");
            element.find("a > span").attr("role", "presentation");
          };

          // Run immediately for static markup
          applyFooterA11y();

          // Re-run whenever async directives (like gn-static-pages-list-viewer) add child nodes
          var observer = new MutationObserver(function () {
            applyFooterA11y();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Restore ARIA role and label attributes on the search results
  // view switcher dropdown (Grid / List) in GeoNetwork 4.4 (A11Y improvement)
  module.directive("ngShow", [
    function () {
      return {
        restrict: "A",
        link: function (scope, element, attrs) {
          if (attrs.ngShow !== "listOfResultTemplate.length > 1") {
            return;
          }

          var applyTemplateSwitcherA11y = function () {
            element
              .find("button.dropdown-toggle")
              .attr("aria-label", "Change results template");
            element.find("ul.dropdown-menu").attr("role", "menu");
            element.find("ul.dropdown-menu li").attr("role", "presentation");
            element.find("ul.dropdown-menu li > a").attr("role", "option");
          };

          // Run immediately for static button markup
          applyTemplateSwitcherA11y();

          // Re-run once ng-repeat populates the Grid / List items
          var observer = new MutationObserver(function () {
            applyTemplateSwitcherA11y();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility roles (presentation, separator, option)
  // on both dropdowns inside the search results selection widget in GeoNetwork 4.4
  module.directive("gnSelect", [
    function () {
      return {
        restrict: "C",
        link: function (scope, element) {
          var applySelectionWidgetChanges = function () {
            element.find("ul.dropdown-menu li:not(.divider)").attr("role", "presentation");
            element.find("ul.dropdown-menu li.divider").attr("role", "separator");
            element.find("ul.dropdown-menu li > a").attr("role", "option");
          };

          applySelectionWidgetChanges();

          var observer = new MutationObserver(function () {
            applySelectionWidgetChanges();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility roles (presentation, option)
  // on the search results sort-by dropdown in GeoNetwork 4.4
  module.directive("sortbyCombo", [
    function () {
      return {
        restrict: "A",
        link: function (scope, element) {
          var applySortByA11y = function () {
            element.find("ul.dropdown-menu li").attr("role", "presentation");
            element.find("ul.dropdown-menu li > a").attr("role", "option");
          };

          applySortByA11y();

          var observer = new MutationObserver(function () {
            applySortByA11y();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility roles (presentation, option)
  // on the pagination records-per-page dropdown in GeoNetwork 4.4
  module.directive("pagination", [
    function () {
      return {
        restrict: "C",
        link: function (scope, element) {
          var applyPaginationA11y = function () {
            element.find("ul.dropdown-menu li").attr("role", "presentation");
            element.find("ul.dropdown-menu li > a").attr("role", "option");
          };

          applyPaginationA11y();

          var observer = new MutationObserver(function () {
            applyPaginationA11y();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility attributes (aria-label and tabindex="-1")
  // on thumbnail links inside gn-metadata-card in GeoNetwork 4.4
  module.directive("gnMetadataCard", [
    function () {
      return {
        restrict: "E",
        link: function (scope, element) {
          var applyCardA11y = function () {
            var thumbWrapper = element.find(".gn-md-thumbnail");
            var labelText = thumbWrapper.attr("title") || "";
            var localThumbLink = thumbWrapper.find('a[data-ng-hide="md.remoteUrl"]');

            if (localThumbLink.length) {
              localThumbLink.attr("tabindex", "-1");
              var currentLabel = localThumbLink.attr("aria-label") || "";
              if (labelText && (!currentLabel || currentLabel.indexOf("{{") !== -1)) {
                localThumbLink.attr("aria-label", labelText);
              }
            }
          };

          applyCardA11y();

          var observer = new MutationObserver(function () {
            applyCardA11y();
          });
          observer.observe(element[0], {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["title"]
          });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility roles (presentation, option)
  // on the saved-selections ("Add to ...") dropdown in GeoNetwork 4.4
  module.directive("gnSavedSelectionsAction", [
    function () {
      return {
        restrict: "A",
        link: function (scope, element) {
          var applySavedSelectionsA11y = function () {
            element.find("ul.dropdown-menu li").attr("role", "presentation");
            element.find("ul.dropdown-menu li > a").attr("role", "option");
          };

          applySavedSelectionsA11y();

          var observer = new MutationObserver(function () {
            applySavedSelectionsA11y();
          });
          observer.observe(element[0], { childList: true, subtree: true });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility roles and decorative avatar alt=""
  // on the top-right user menu in GeoNetwork 4.4 (runs after ng-if via usernameDropdown class)
  module.directive("usernameDropdown", [
    function () {
      return {
        restrict: "C",
        priority: -100,
        link: function (scope, element) {
          var applySigninMenuA11y = function () {
            if (element.attr("role") !== "navigation") {
              element.attr("role", "navigation");
            }
            element.find("li.dropdown").each(function () {
              if (this.getAttribute("role") !== "navigation") {
                this.setAttribute("role", "navigation");
              }
            });
            element.find("ul.dropdown-menu").each(function () {
              if (this.getAttribute("role") !== "navigation") {
                this.setAttribute("role", "navigation");
              }
            });
            element.find("li.text-center").each(function () {
              if (this.getAttribute("role") !== "presentation") {
                this.setAttribute("role", "presentation");
              }
            });
            // Keep avatar images decorative (alt="") even after Angular interpolates alt="Avatar"
            element.find("img.img-circle").each(function () {
              if (this.getAttribute("alt") !== "") {
                this.setAttribute("alt", "");
              }
            });
          };

          applySigninMenuA11y();

          var observer = new MutationObserver(function () {
            applySigninMenuA11y();
          });
          observer.observe(element[0], {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["alt", "role"]
          });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Match Live role="navigation" on the language switcher form
  module.directive("gnLanguagesMenu", [
    function () {
      return {
        restrict: "A",
        link: function (scope, element) {
          element.attr("role", "navigation");
        }
      };
    }
  ]);

  // Added for NRW: Match Live accessibility roles on the main top navigation bar
  // (ul.nav.navbar-nav.gn-menu-xs) and static page items/submenus in GeoNetwork 4.4
  module.directive("gnMenuXs", [
    function () {
      return {
        restrict: "C",
        priority: -100,
        link: function (scope, element) {
          // Only target the top-level navbar <ul>, not sub-dropdowns
          if (!element.hasClass("navbar-nav")) {
            return;
          }

          var applyTopNavA11y = function () {
            if (element.attr("role") !== "navigation") {
              element.attr("role", "navigation");
            }

            element.children("li[data-ng-repeat-start]").each(function () {
              if (this.getAttribute("role") !== "navigation") {
                this.setAttribute("role", "navigation");
              }
            });

            element.children("li[data-ng-repeat-end]").each(function () {
              if (this.getAttribute("aria-hidden") !== "true") {
                this.setAttribute("aria-hidden", "true");
              }
            });

            element
              .children(
                "li[gn-portal-switcher], li[gn-search-menu], li[gn-map-menu], li[gn-contribute-menu], li[gn-admin-menu]"
              )
              .each(function () {
                if (this.getAttribute("role") !== "navigation menuitem") {
                  this.setAttribute("role", "navigation menuitem");
                }
              });

            element.children("li[gn-static-page-menu]").each(function () {
              if (this.getAttribute("role") !== "navigation presentation") {
                this.setAttribute("role", "navigation presentation");
              }

              // If static page is a dropdown submenu
              var toggle = this.querySelector("a.dropdown-toggle");
              if (toggle && toggle.getAttribute("role") !== "button") {
                toggle.setAttribute("role", "button");
              }

              var submenuUl = this.querySelector("ul.dropdown-menu");
              if (submenuUl) {
                if (submenuUl.getAttribute("role") !== "menu") {
                  submenuUl.setAttribute("role", "menu");
                }
                var subItems = submenuUl.querySelectorAll("li");
                for (var s = 0; s < subItems.length; s++) {
                  if (subItems[s].getAttribute("role") !== "presentation") {
                    subItems[s].setAttribute("role", "presentation");
                  }
                }
              }

              // Direct links (single items and submenu child links)
              var links = this.querySelectorAll("a:not(.dropdown-toggle)");
              for (var i = 0; i < links.length; i++) {
                if (links[i].getAttribute("role") !== "link") {
                  links[i].setAttribute("role", "link");
                }
                var spans = links[i].querySelectorAll("span");
                for (var j = 0; j < spans.length; j++) {
                  if (spans[j].getAttribute("role") !== "presentation") {
                    spans[j].setAttribute("role", "presentation");
                  }
                }
              }
            });
          };

          applyTopNavA11y();

          var observer = new MutationObserver(function () {
            applyTopNavA11y();
          });
          observer.observe(element[0], {
            childList: true,
            subtree: true
          });

          scope.$on("$destroy", function () {
            observer.disconnect();
          });
        }
      };
    }
  ]);

  // Added for NRW: Prevent autofocus on homepage search input from stealing initial
  // keyboard focus before the user can Tab to the top "Skip and go to the content" link.
  module.directive("autofocus", [
    "$timeout",
    function ($timeout) {
      return {
        restrict: "A",
        compile: function (tElement) {
          // Remove autofocus from the template before DOM insertion so the browser never triggers it
          tElement.removeAttr("autofocus");
          return function (scope, element) {
            element.removeAttr("autofocus");
            $timeout(function () {
              if (document.activeElement === element[0]) {
                element[0].blur();
              }
            }, 0);
          };
        }
      };
    }
  ]);

  // Added for NRW: Redirect Welsh sessions to the Welsh NRW site when rejecting cookies
  module.config([
    "$provide",
    function ($provide) {
      $provide.decorator("cookiewarningDirective", [
        "$delegate",
        "$window",
        "$cookies",
        "$translate",
        function ($delegate, $window, $cookies, $translate) {
          var directive = $delegate[0];
          var origLink = directive.link;

          directive.compile = function () {
            return function (scope, element, attrs, ctrl) {
              if (origLink) {
                origLink.apply(this, arguments);
              }

              scope.goAway = function () {
                $window.localStorage.removeItem("cookiesAccepted");

                angular.forEach($cookies.getAll(), function (value, key) {
                  if (key.indexOf("NAV-") > -1) {
                    $window.sessionStorage.setItem(key, value);
                    $cookies.remove(key);
                  }
                });

                if (
                  scope.cookieWarningRejectLink &&
                  scope.cookieWarningRejectLink.trim().length !== 0
                ) {
                  var rejectUrl = scope.cookieWarningRejectLink;
                  var lang = $translate.use();

                  if (lang === "wel" || lang === "cym" || lang === "cy") {
                    rejectUrl = "https://cyfoethnaturiol.cymru/?lang=cy";
                  }

                  $window.location.href = rejectUrl;
                } else {
                  $window.history.back();
                }
              };
            };
          };

          return $delegate;
        }
      ]);
    }
  ]);

  // Added for NRW:
  // Make the heart empty (fa-heart-o) on the Search page results and the record view
  // when the record is in at least one list
  (function () {
    function updateSavedHearts() {
      // Search results dropdown button (in any list = solid, no list = empty)
      document.querySelectorAll('[data-gn-saved-selections-action] .btn-group').forEach(function (group) {
        var removeHeader = group.querySelector('.dropdown-header[data-ng-show="canBeRemoved()"]');
        var icon = group.querySelector('button .fa');
        if (removeHeader && icon) {
          var inAnyList = !removeHeader.classList.contains('ng-hide');
          icon.classList.toggle('fa-heart', inAnyList);
          icon.classList.toggle('fa-heart-o', !inAnyList);
        }
      });

      // Record view favourite button (.active = solid, not .active = empty)
      document.querySelectorAll('.gn-favorite-btn button').forEach(function (btn) {
        var icon = btn.querySelector('.fa');
        if (icon) {
          var isFav = btn.classList.contains('active');
          icon.classList.toggle('fa-heart', isFav);
          icon.classList.toggle('fa-heart-o', !isFav);
        }
      });
    }

    updateSavedHearts();
    var observer = new MutationObserver(updateSavedHearts);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  })();

  // Added for NRW: Use localized Welsh title in the delete confirmation modal
  // when available on the metadata record (GeoNetwork 4.4)
  module.run([
    "$translate",
    function ($translate) {
      $(document).on("show.bs.modal", "#gn-confirm-remove-metadata", function () {
        var modalScope = angular.element(this).scope();
        if (!modalScope) {
          return;
        }

        modalScope.getMetadataDeleteConfirmMessage = function () {
          var md =
            modalScope.metadataToDelete ||
            (modalScope.mdView &&
              modalScope.mdView.current &&
              modalScope.mdView.current.record);

          if (!md) {
            $("#gn-confirm-remove-metadata").modal("hide");
            return "";
          }

          var lang = $translate.use();
          var title = md.resourceTitle;

          if (
            (lang === "wel" || lang === "cym" || lang === "cy") &&
            md.resourceTitleObject
          ) {
            title =
              md.resourceTitleObject.langwel ||
              md.resourceTitleObject.langcym ||
              md.resourceTitleObject.wel ||
              md.resourceTitleObject.cym ||
              title;
          }

          return $translate.instant("metadataDeleteConfirm", {
            title: title
          });
        };

        if (!modalScope.$$phase) {
          modalScope.$apply();
        }
      });
    }
  ]);
})();